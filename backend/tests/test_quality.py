"""Data-quality guards: IT relevance gate and Telegram title/company sanity checks.

Cases are real titles/companies observed in live Telegram and Habr collection.
"""

from datetime import UTC, datetime

import pytest

from app.collectors.base import RawVacancy
from app.collectors.telegram import clean_title, plausible_company, plausible_title
from app.pipeline.normalize import normalize
from app.pipeline.quality import is_it


def _n(title: str, desc: str = "", skills=None):
    return normalize(RawVacancy(source="habr", external_id="x", url="u", title=title, company="X",
                                description=desc, published_at=datetime.now(UTC), skills_hint=skills or []))


@pytest.mark.parametrize("title", [
    "Senior Python Developer", "Программист 1С", "Инженер по тестированию / QA Engineer", "Data Engineer",
    "Product Manager (Hotels)", "Системный администратор", "Team Lead IT Infrastructure & Support",
    "Автотестировщик/AQA (Python)", "Старший менеджер продукта",
])
def test_it_titles_pass(title):
    assert is_it(_n(title))


@pytest.mark.parametrize("title,skills", [
    ("Лидогенератор (организатор бизнес-встреч) по Казахстану", ["Ведение переговоров", "Machine Learning"]),
    ("Head of Sales", []),
    ("Business Development Manager", ["Переговоры"]),
])
def test_non_it_titles_rejected(title, skills):
    assert not is_it(_n(title, skills=skills))


def test_non_it_title_with_real_stack_passes():
    assert is_it(_n("Специалист по автоматизации", "Python, PostgreSQL, Docker"))


@pytest.mark.parametrize("title", [
    "Senior", "Должен знать каждый дизайнер", "Что важно для DS/ML-специалистов",
    "самостоятельно вести DS-решения от идеи до production", "Ozon Tech запустил ML&DS Fаst Track",
])
def test_bad_telegram_titles(title):
    assert not plausible_title(title)


@pytest.mark.parametrize("title", ["Python developer", "Junior+ QA Engineer (manual)", "Senior Data Scientist"])
def test_good_telegram_titles(title):
    assert plausible_title(title)


def test_clean_title():
    assert clean_title("SEO- специалиста(строго") == "SEO- специалиста"
    assert clean_title("Senior system analyst в стабильную финтех компанию Узбекистана") == "Senior system analyst"


@pytest.mark.parametrize("bad", ["Маркетинг", "Поддержка", "Что предстоит", "NDA", "Топ навыки для роста в дизайне",
                                 "Разрабатывает систематические торговые стратегии на стыке финансовых рынков"])
def test_generic_companies_dropped(bad):
    assert plausible_company(bad) is None


@pytest.mark.parametrize("good", ["Альфа-Банк", "Swordfish Security", "Rambler&Co", "WB—Tech", "Группа Rubytech"])
def test_real_companies_kept(good):
    assert plausible_company(good) == good


def test_jsonld_jobposting_devkg_page():
    """DevKG: a real saved page with schema.org JobPosting → RawVacancy (KGS salary, Bishkek, company)."""
    from pathlib import Path

    from app.collectors.jsonld import extract_job_postings, parse_sitemap, posting_to_raw

    html = (Path(__file__).parent / "fixtures" / "devkg_job.html").read_text(encoding="utf-8")
    jps = extract_job_postings(html)
    assert len(jps) == 1
    raw = posting_to_raw("devkg", jps[0], "https://devkg.com/ru/x")
    assert raw.title == "Программист 1С" and raw.external_id == "20119"
    assert (raw.salary_from, raw.salary_to, raw.currency) == (80000, 120000, "KGS")
    assert raw.company and "Шоро" in raw.company and raw.country == "Кыргызстан"
    n = normalize(raw)
    assert n.city == "Бишкек" and n.currency == "KGS" and "1C" in n.skills

    xml = ("<urlset><url><loc>https://devkg.com/ru/vakansiya-a-1</loc><lastmod>2026-11-18T05:49:13.854Z</lastmod>"
           "</url><url><loc>https://devkg.com/en/job-a-1</loc></url></urlset>")
    assert [u for u, _ in parse_sitemap(xml)] == ["https://devkg.com/ru/vakansiya-a-1", "https://devkg.com/en/job-a-1"]


def test_hourly_and_yearly_salaries_become_monthly():
    from app.collectors.jsonld import posting_to_raw

    yearly = {"title": "Dev", "baseSalary": {"currency": "USD", "value": {"minValue": 60000, "maxValue": 72000, "unitText": "YEAR"}}}
    r = posting_to_raw("x", yearly, "u")
    assert (r.salary_from, r.salary_to) == (5000, 6000)
    remote = {"title": "Dev", "jobLocationType": "TELECOMMUTE"}
    assert posting_to_raw("x", remote, "u").work_format == "remote"


def test_geekjob_listing_and_posting():
    from pathlib import Path

    from app.collectors.geekjob import listing_links
    from app.collectors.jsonld import extract_job_postings, posting_to_raw

    fx = Path(__file__).parent / "fixtures"
    links = listing_links((fx / "geekjob_list.html").read_text(encoding="utf-8"))
    assert len(links) >= 10 and all(u.startswith("https://geekjob.ru/vacancy/") for u in links)
    assert len(set(links)) == len(links)
    jp = extract_job_postings((fx / "geekjob_vacancy.html").read_text(encoding="utf-8"))[0]
    raw = posting_to_raw("geekjob", jp, links[0])
    assert raw.title and raw.company == "WIM.Agency" and raw.city == "Москва" and raw.external_id == "172461"


@pytest.mark.parametrize("title", [
    "Бeз опыта / Обработка и сортировка данных / Заполнeниe таблиц",  # latin "e" inside Cyrillic words
    "Без опыта: заполнение таблиц на дому",
    "Оператор ПК, заработок от 5000 в день",
])
def test_spam_postings_rejected(title):
    assert not is_it(_n(title, "Python, SQL"))


@pytest.mark.parametrize("title", ["Python-разработчик", "QA-инженер (Middle)", "Программист 1С", "IT-специалист"])
def test_mixed_script_compound_titles_are_not_spam(title):
    from app.pipeline.quality import homoglyph_words

    assert homoglyph_words(title) == 0


def test_single_typo_homoglyph_is_not_spam():
    assert is_it(_n("Product Analyst | Cтарший продуктовый аналитик"))  # Latin "C" typo, real vacancy


def test_plain_text_description_becomes_structured_html():
    from app.pipeline.normalize import text_to_html

    h = text_to_html("Ищем Python-разработчика.\n\nТребования:\n• Python 3\n• PostgreSQL\n- Docker\n\nУсловия: удалёнка • ДМС • <b>бонусы</b>")
    assert "<p><strong>Требования:</strong></p>" in h
    assert "<ul><li>Python 3</li><li>PostgreSQL</li><li>Docker</li></ul>" in h
    assert "<li>ДМС</li>" in h and "&lt;b&gt;" in h  # inline bullets split; raw HTML in text is escaped
    assert text_to_html("<p>already html</p>") == "<p>already html</p>"


@pytest.mark.parametrize("title", ["$Lead", "PHP-бинго", "MUGALIM", "Продакт-менеджерам",
                                   "50 полезных сайтов для IT-специалиста",
                                   "В России хотят продавать игры с разрешения государства и платформ"])
def test_telegram_junk_titles_rejected(title):
    assert not plausible_title(title)


def test_stop_words_lookalikes_forms_and_synonyms():
    from app.pipeline.textmatch import stop_word_hits, token_canonical

    assert stop_word_hits(["1С"], "1C Developer (Senior)") == ["1С"]  # Cyrillic С vs Latin C
    assert stop_word_hits(["стажировка"], "Оплачиваемые стажировки в Яндексе") == ["стажировка"]
    assert stop_word_hits(["стажировка"], "Стажёр-аналитик") == ["стажировка"]
    assert stop_word_hits(["1С"], "Senior Python Developer") == []
    assert token_canonical("пайтон") == "Python" and token_canonical("джава") == "Java"
    assert token_canonical("c++") == "C++" and token_canonical("c#") == "C#" and token_canonical("с++") == "C++"


@pytest.mark.parametrize("title,expected", [
    ("UX/UI-дизайнер", "design"), ("Моушн-дизайнер", "design"), ("Junior Creative / Graphic Designer", "design"),
    ("Technical / VFX Artist", "design"), ("Видеомонтажёр для Reels", "design"), ("Product Designer (Senior)", "design"),
    ("Дизайнер интерьеров", None), ("Дизайнер одежды", None), ("Мастер маникюра и дизайна ногтей", None),
    ("Frontend-разработчик (UI kit)", "it"), ("Программист ЧПУ", None), ("Технолог-разработчик", None),
    ("Senior Python Developer", "it"), ("BI-аналитик (визуализация)", "it"),
])
def test_classify_sections(title, expected):
    from app.pipeline.quality import classify

    assert classify(_n(title)) == expected


def test_freelance_project_detection():
    from app.collectors.telegram import is_project

    assert is_project("Нужен дизайнер на лендинг, бюджет 30к, срок сдачи 5 дней")
    assert is_project("Ищу исполнителя: сделать логотип для кофейни")
    assert not is_project("UI/UX дизайнер в штат, оформление по ТК, ДМС, работа с заказчиком")
