"""«Работа России» (trudvsem.ru) — official open-data API of the Russian state job portal.

Open data, published for reuse: https://opendata.trudvsem.ru. We query IT and design keywords and keep
only postings from relevant specialisations ("программист ЧПУ" from manufacturing is not an IT job).
Employer contacts in the payload are deliberately not stored or shown.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from dateutil import parser as dtparser

from app.collectors.base import BaseCollector, CollectorError, RawVacancy, register
from app.collectors.http import fetch

API = "https://opendata.trudvsem.ru/api/v1/vacancies"
QUERIES = [  # IT and design interleaved so a capped run still covers both sections
    "программист", "дизайнер", "разработчик", "веб-дизайнер", "аналитик данных", "ui ux", "системный аналитик",
    "моушн", "тестировщик", "3d", "системный администратор", "иллюстратор", "devops", "видеомонтаж", "1С",
]
RELEVANT = ("информационные технологии", "маркетинг, реклама", "искусство, культура")


def map_vacancy(v: dict) -> RawVacancy | None:
    spec = ((v.get("category") or {}).get("specialisation") or "").lower()
    if not any(r in spec for r in RELEVANT):
        return None
    title = (v.get("job-name") or "").strip()
    if not title:
        return None
    parts = []
    for label, key in (("Обязанности", "duty"), ("Требования", "requirements"), ("Квалификация", "qualification"),
                       ("Условия", "benefit")):
        if val := (v.get(key) or "").strip():
            parts.append(f"{label}:\n{val}")
    if sched := v.get("schedule"):
        parts.append(f"График: {sched}")
    exp = (v.get("requirement") or {}).get("experience")
    grade = None
    if isinstance(exp, int):
        grade = "junior" if exp <= 2 else "middle" if exp <= 4 else "senior"
    published = None
    for k in ("date_modify", "creation-date"):
        if v.get(k):
            try:
                published = dtparser.isoparse(v[k])
                if published.tzinfo is None:
                    published = published.replace(tzinfo=UTC)
                break
            except (ValueError, TypeError):
                pass
    region = ((v.get("region") or {}).get("name") or "").replace("Город ", "").strip() or None
    remote = "удал" in (v.get("schedule") or "").lower()
    smin, smax = v.get("salary_min") or None, v.get("salary_max") or None
    return RawVacancy(
        source="trudvsem",
        external_id=str(v.get("id")),
        url=v.get("vac_url") or "https://trudvsem.ru",
        title=title[:300],
        company=((v.get("company") or {}).get("name") or None),
        description="\n\n".join(parts),
        published_at=published,
        salary_from=smin,
        salary_to=smax if smax and smax != smin else smax,
        currency="RUB" if (smin or smax) else None,
        city=region,
        country="Россия",
        work_format="remote" if remote else None,
        grade_hint=grade,
        skills_hint=[s for s in (v.get("skills") or []) if isinstance(s, str)][:15],
        # contacts are intentionally dropped
        payload={k: v.get(k) for k in ("id", "job-name", "category", "region", "salary_min", "salary_max",
                                        "creation-date", "date_modify", "schedule", "requirement")},
    )


@register("trudvsem")
class TrudVsemCollector(BaseCollector):
    title = "Работа России"
    min_interval = 1.0
    per_query = 60
    min_batch = 450  # one cheap API call per query: collect a full slice regardless of the global limit
    max_age_days = 21

    async def collect(self, limit: int = 300) -> list[RawVacancy]:
        since = (datetime.now(UTC) - timedelta(days=self.max_age_days)).strftime("%Y-%m-%dT%H:%M:%SZ")
        limit = max(limit, self.min_batch)
        out: dict[str, RawVacancy] = {}
        errors = 0
        for q in QUERIES:
            try:
                data = await fetch(self.key, API, params={"text": q, "limit": self.per_query, "offset": 0,
                                                          "modifiedFrom": since},
                                   as_json=True, min_interval=self.min_interval, timeout=40)
            except CollectorError:
                errors += 1
                continue
            for item in ((data or {}).get("results") or {}).get("vacancies") or []:
                raw = map_vacancy(item.get("vacancy") or {})
                if raw and raw.external_id not in out:
                    out[raw.external_id] = raw
            if len(out) >= limit:
                break
        if errors == len(QUERIES):
            raise CollectorError("trudvsem: API unreachable")
        return list(out.values())[:limit]
