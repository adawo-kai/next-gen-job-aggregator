"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Clock, Laptop, MapPin, Monitor, Sparkles } from "lucide-react";
import type { VacancyCard as TVacancy } from "@/lib/types";
import { cn, FORMAT_LABEL, GRADE_LABEL, timeAgo } from "@/lib/utils";
import { Card, Skeleton } from "@/components/ui/primitives";
import { isDesign, isProject } from "@/lib/sections";
import { AddToTrackerButton, BudgetText, CompanyAvatar, GhostBadge, MatchRing, ProjectBadge, RedFlagChips, SalaryText, SourceStack, TagChip, TrustScore, WaterMeter } from "./bits";

const GRADE_TONE: Record<string, string> = {
  intern: "text-teal-600 dark:text-teal-300 bg-teal-500/10 ring-teal-500/25",
  junior: "text-sky-600 dark:text-sky-300 bg-sky-500/10 ring-sky-500/25",
  middle: "text-violet-600 dark:text-violet-300 bg-violet-500/10 ring-violet-500/25",
  senior: "text-fuchsia-600 dark:text-fuchsia-300 bg-fuchsia-500/10 ring-fuchsia-500/25",
  lead: "text-amber-600 dark:text-amber-300 bg-amber-500/10 ring-amber-500/25",
};

export function GradeBadge({ grade }: { grade: string | null }) {
  if (!grade) return null;
  return (
    <span className={cn("inline-flex h-5 items-center rounded-md px-1.5 text-[11px] font-semibold ring-1 ring-inset", GRADE_TONE[grade])}>
      {GRADE_LABEL[grade as keyof typeof GRADE_LABEL] ?? grade}
    </span>
  );
}

export function VacancyCard({ v, index = 0, compact = false }: { v: TVacancy; index?: number; compact?: boolean }) {
  const project = isProject(v);
  const design = isDesign(v) || project;
  const maxTags = compact ? 4 : 7;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.035, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* One link per card (the title) stretched over the whole card with ::after; the other interactive
          bits (source links, tooltips, «В трекер») sit above it with relative z-10, never inside the <a>. */}
      <article className="group">
        <Card
          className={cn(
            "relative overflow-hidden p-4 transition-all duration-200 focus-within:border-border-strong hover:-translate-y-px hover:border-border-strong hover:shadow-[0_12px_40px_-16px_var(--glow)] sm:p-5",
            v.is_ghost && "opacity-[0.82] hover:opacity-100 focus-within:opacity-100",
            project && "bg-[linear-gradient(135deg,color-mix(in_oklab,#ff6ad5_5%,var(--card)),var(--card)_45%,color-mix(in_oklab,#fb923c_4%,var(--card)))]",
          )}
        >
          {/* projects: a gradient spine on the left edge */}
          {project && <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[#ff6ad5] via-[#a78bfa] to-[#fb923c]" />}
          {/* hover glow */}
          <div className="pointer-events-none absolute -right-24 -top-24 h-48 w-48 rounded-full bg-primary/10 opacity-0 blur-3xl transition-opacity duration-300 group-hover:opacity-100" />

          <div className="flex gap-4">
            <CompanyAvatar name={v.company.name} logo={v.company.logo_url} size={compact ? 36 : 42} />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {project && (
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <ProjectBadge />
                      <span className="inline-flex h-5 items-center gap-1 rounded-md bg-muted px-1.5 text-[11px] font-medium text-muted-foreground ring-1 ring-inset ring-border">
                        <Laptop className="h-3 w-3" aria-hidden />
                        Фриланс
                      </span>
                    </div>
                  )}
                  <h3 className="text-[15.5px] font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary line-clamp-2">
                    {/* no viewport prefetch: an infinite list would fire dozens of RSC requests at once */}
                    <Link
                      href={`/vacancies/${v.id}`}
                      prefetch={false}
                      className="outline-none after:absolute after:inset-0 after:z-0 after:rounded-2xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring"
                    >
                      {v.title}
                    </Link>
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted-foreground">
                    <span className="font-medium text-foreground/80">{v.company.name}</span>
                    {v.company.trust_score != null && (
                      <span className="relative z-10">
                        <TrustScore score={v.company.trust_score} withLabel={false} />
                      </span>
                    )}
                    {v.city && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {v.city}
                      </span>
                    )}
                    {v.format && (
                      <span className="inline-flex items-center gap-1">
                        <Monitor className="h-3 w-3" />
                        {FORMAT_LABEL[v.format]}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {timeAgo(v.published_at)}
                    </span>
                  </div>
                </div>
                {v.match_score != null && (
                  <div className="relative z-10">
                    <MatchRing score={v.match_score} size={compact ? 42 : 50} accent={design} />
                  </div>
                )}
              </div>

              <div className="relative z-10 mt-3 flex w-fit max-w-full flex-wrap items-center gap-x-3 gap-y-2">
                {project ? <BudgetText salary={v.salary} className="text-[15px]" /> : <SalaryText salary={v.salary} className="text-[15px]" />}
                {!project && <GradeBadge grade={v.grade} />}
              </div>

              {!compact && v.summary?.what_to_do?.[0] && (
                <p className="mt-2.5 flex gap-2 text-[13px] leading-relaxed text-muted-foreground line-clamp-2">
                  <Sparkles className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", design ? "text-pink-400" : "text-violet-400")} />
                  <span>{v.summary.what_to_do.slice(0, 2).join(". ")}</span>
                </p>
              )}

              {(v.is_ghost || v.red_flags.length > 0) && (
                <div className="relative z-10 mt-3 flex w-fit max-w-full flex-wrap gap-1.5">
                  {v.is_ghost && <GhostBadge reason={v.ghost_reason} repostCount={v.repost_count} />}
                  <RedFlagChips flags={v.red_flags} max={compact ? 1 : 3} />
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {v.tags.slice(0, maxTags).map((t) => (
                  <TagChip key={t} tag={t} tinted={design} />
                ))}
                {v.tags.length > maxTags && <span className="px-1 py-0.5 text-[11.5px] text-muted-foreground">+{v.tags.length - maxTags}</span>}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                <div className="relative z-10 flex flex-wrap items-center gap-3">
                  <SourceStack sources={v.sources} />
                  {!compact && <WaterMeter score={v.water_score} />}
                </div>
                <AddToTrackerButton vacancyId={v.id} size={compact ? "icon-sm" : "sm"} variant="ghost" className="touch-hit relative z-10" />
              </div>
            </div>
          </div>
        </Card>
      </article>
    </motion.div>
  );
}

export function VacancyCardSkeleton() {
  return (
    <Card className="p-5">
      <div className="flex gap-4">
        <Skeleton className="h-[42px] w-[42px] rounded-xl" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-full" />
          <div className="flex gap-1.5">
            {["w-12", "w-16", "w-10", "w-14"].map((w) => (
              <Skeleton key={w} className={`h-5 ${w}`} />
            ))}
          </div>
          <div className="flex justify-between border-t pt-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-7 w-24" />
          </div>
        </div>
      </div>
    </Card>
  );
}
