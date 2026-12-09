"use client";

import { AnimatePresence, motion } from "motion/react";
import type { Category, Kind } from "@/lib/types";
import { SECTION_COPY } from "@/lib/sections";
import { KindToggle, SectionSwitcher } from "./section-switcher";

const EASE = [0.22, 1, 0.36, 1] as const;
const swap = {
  initial: { opacity: 0, y: 8, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  exit: { opacity: 0, y: -6, filter: "blur(6px)" },
  transition: { duration: 0.32, ease: EASE },
};

export type SectionCounts = { it: number; design: number; designJob: number; designProject: number } | null;

/**
 * Section switcher + hero heading of the home page. Rendered both by the interactive search and,
 * without handlers, as the server-rendered Suspense fallback (crawlers see the IT heading).
 */
export function HomeHero({
  category = "it",
  kind,
  counts,
  onCategory,
  onKind,
}: {
  category?: Category;
  kind?: Kind;
  counts?: SectionCounts;
  onCategory?: (c: Category) => void;
  onKind?: (k: Kind | undefined) => void;
}) {
  const copy = SECTION_COPY[category];
  return (
    <section className="relative text-center">
      <div className="flex justify-center sm:pt-4">
        <SectionSwitcher value={category} onChange={(c) => onCategory?.(c)} counts={counts} controls="results" />
      </div>

      {/* one slot, two contents: the live-sources badge (IT) or the jobs/projects toggle (design) */}
      <div className="relative mt-4 flex justify-center sm:mb-5 sm:mt-10 sm:h-10 sm:items-center">
        <AnimatePresence initial={false} mode="popLayout">
          {category === "design" ? (
            <motion.div key="kind" {...swap} className="max-w-full">
              <KindToggle
                value={kind}
                onChange={(k) => onKind?.(k)}
                counts={counts ? { all: counts.design, job: counts.designJob, project: counts.designProject } : null}
              />
            </motion.div>
          ) : (
            <motion.div
              key="live"
              {...swap}
              className="hidden max-w-full items-center gap-2 rounded-full border bg-card/60 px-3 py-1 text-[12px] text-muted-foreground backdrop-blur sm:inline-flex"
            >
              <span className="relative flex h-1.5 w-1.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              <span>Habr Карьера · GeekJob · DevKG · Telegram — обновляется каждые 20 минут</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <h1 className="relative mx-auto mt-5 max-w-4xl text-balance text-[27px] font-semibold leading-[1.15] tracking-[-0.03em] sm:mt-0 sm:text-6xl sm:leading-[1.02] sm:tracking-[-0.035em]">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span key={category} {...swap} className="block">
            <span className="text-gradient">{copy.heroTop}</span>
            <br />
            <span className="text-section">{copy.heroAccent}</span>
          </motion.span>
        </AnimatePresence>
      </h1>
      <div className="relative mx-auto mt-4 hidden max-w-xl sm:block">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.p key={category} {...swap} className="text-balance text-base leading-relaxed text-muted-foreground">
            {copy.subtitle}
          </motion.p>
        </AnimatePresence>
      </div>
    </section>
  );
}
