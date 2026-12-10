"""One collection pass without Celery: migrations, FX rates, every live source, enrichment pipeline.

Used where no long-running worker exists (the serverless deployment): a scheduled GitHub Actions job runs
`python -m scripts.collect_once` against the production database. Needs DATABASE_URL and REDIS_URL
(an ephemeral Redis is enough: it only holds the circuit breaker and FX cache).
"""

from __future__ import annotations

import asyncio

from app.bootstrap import migrate
from app.config import get_settings
from app.observability import log, setup_logging


async def main() -> None:
    setup_logging("collect_once")
    s = get_settings()
    await asyncio.to_thread(migrate)

    from app.worker import _collect, _fx, _pipeline

    try:
        log.info("fx_done", **(await _fx()))
    except Exception as e:  # stale rates are fine, collection must go on
        log.warning("fx_failed", error=str(e)[:300])

    for src in s.enabled_sources:
        if src == "demo":
            continue
        try:
            await _collect(src, s.collect_limit)
        except Exception as e:  # one broken source must not stop the others
            log.error("collect_crashed", source=src, error=str(e)[:300])
        # enrich after every source: if the job hits its time limit, what was collected is already usable
        log.info("pipeline_done", source=src, **(await _pipeline()))


if __name__ == "__main__":
    asyncio.run(main())
