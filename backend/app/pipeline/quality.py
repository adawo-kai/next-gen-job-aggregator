"""Relevance gate: the aggregator is about IT jobs, general job boards also carry sales/ops roles.

A posting passes when its title names an IT role, or when the text carries enough real tech
skills (soft skills and business terms from source tags don't count).
"""

from __future__ import annotations

import re

from app.pipeline import skills as sk
from app.pipeline.normalize import Normalized

IT_TITLE = re.compile(
    r"разработ|программист|developer|\bdev\b|engineer|инженер|архитект|architect|devops|\bsre\b|"
    r"\bqa\b|тестировщ|тестирован|\btest|аналитик|analyst|\bdata|\bдата|\bml\b|\bai\b|\bllm\b|"
    r"machine learning|машинн|backend|бэкенд|бекенд|frontend|фронтенд|fullstack|фулстек|full-stack|"
    r"\bios\b|android|mobile|мобильн|\bgo\b|golang|python|java|kotlin|php|ruby|rust|\bc\+\+|\bc#|\.net|"
    r"node|react|vue|angular|typescript|javascript|1с|1c|\bsap\b|\berp\b|crm-систем|администратор|admin|"
    r"системн|сетев|network|security|безопасност|pentest|пентест|tech ?lead|техлид|тимлид|team ?lead|\bcto\b|"
    r"product (?:manager|owner)|продакт|менеджер продукт|руководитель продукт|технический писатель|technical writer|работе с данн|"
    r"\bданных\b|менеджер проект\w* (?:в it|разработ)|project manager|проджект|scrum|agile|"
    r"gamedev|unity|unreal|геймдев|embedded|встраива|верстальщик|web|веб|\bit\b|\bит\b|"
    r"support engineer|техподдерж|helpdesk|\bdba\b|баз данных|database|cloud|облач|kubernetes|platform",
    re.I,
)
# tags that sources attach but that alone say nothing about an IT role
SOFT = {"Machine Learning"}


_CYR = re.compile(r"[а-яё]", re.I)
_LAT = re.compile(r"[a-z]", re.I)
_SCAM = re.compile(
    r"без опыта.{0,40}(заполнени|ввод данных|сортировк|набор текст|перепечат)|"
    r"(заработ|доход)\w* от \d+ ?(?:000|к|k)? ?(?:в день|в неделю|за день)|пассивн\w+ доход|"
    r"оплата каждый день",
    re.I,
)


def homoglyph_words(text: str) -> int:
    """Words mixing Cyrillic and Latin letters ("Бeз", "Заполнeниe") — a classic spam-filter evasion."""
    count = 0
    for w in re.findall(r"[A-Za-zА-Яа-яЁё]{3,}", text):
        if _CYR.search(w) and _LAT.search(w):
            count += 1
    return count


def is_spam(n: Normalized) -> bool:
    # one mixed word is usually a typo ("Cтарший"); spam disguises several words at once
    return homoglyph_words(n.title) >= 2 or bool(_SCAM.search(f"{n.title}\n{n.description_text[:1500]}"))


# Digital design & creative: UI/UX, product, web, graphic, motion, 3D, illustration, video, content creators
DESIGN_TITLE = re.compile(
    r"\bui\b|\bux\b|ui/ux|ux/ui|продуктов\w* дизайн|product design|дизайнер интерфейс|интерфейсов|"
    r"web-?дизайн|веб-?дизайн|web design|графическ\w* дизайн|graphic design|motion|моушн|\b3d\b|3d-|"
    r"иллюстратор|illustrat|арт-?директор|art director|art-director|креатив|creative|бренд-дизайн|brand design|"
    r"визуал|visual design|дизайнер презентаций|дизайнер|designer|artist|vfx|pixel|пиксель|концепт-?художник|"
    r"2d-художник|3d-художник|художник|видеомонтаж|монтаж[её]р|video editor|видеограф|reels|"
    r"контент-?мейкер|content creator|креатор|creator|аниматор|animator|smm-дизайн|типограф|шрифтов",
    re.I,
)
# 'дизайнер' outside digital: interiors, clothes, furniture, nails... not our audience
NOT_DIGITAL_DESIGN = re.compile(
    r"интерьер|ландшафт|одежд|мебел|ногт|маникюр|флорист|кухон|кухни|ювелир|текстил|обув|штор|декор|"
    r"конструктор|машиностро|сварк|парикмах|бровей|ресниц|торт|кондитер|букет|фасад|архитектурн",
    re.I,
)

# "программист ЧПУ", "технолог-разработчик" are manufacturing jobs, not IT
NOT_IT = re.compile(r"чпу|\bcnc\b|станк|технолог-разработчик|разработчик рецептур|пищев", re.I)

CATEGORIES = ("it", "design")


def classify(n: Normalized) -> str | None:
    """'design' | 'it' | None (not our audience, or spam)."""
    if is_spam(n) or NOT_IT.search(n.title):
        return None
    is_dev = re.search(r"разработчик|developer|engineer|инженер|программист|верстальщик|аналитик|analyst", n.title, re.I)
    if DESIGN_TITLE.search(n.title) and not is_dev:  # «Frontend-разработчик (UI)» is still a developer
        # only the title and employer decide: a UI vacancy may well mention "одежда" (a fashion marketplace)
        if NOT_DIGITAL_DESIGN.search(f"{n.title} {n.company or ''}"):
            return None
        return "design"
    if IT_TITLE.search(n.title):
        return "it"
    tech = [s for s in n.skills if s in sk.TAXONOMY and s not in SOFT and s not in sk.DESIGN_SKILLS]
    if len(tech) >= 2:
        return "it"
    return None


def is_it(n: Normalized) -> bool:
    """Kept for callers/tests that only care about the IT feed."""
    return classify(n) == "it"
