"use client";

import { motion } from "motion/react";
import { Briefcase, Code2, Layers3, Palette, Sparkles } from "lucide-react";
import { useRef } from "react";
import type { Category, Kind } from "@/lib/types";
import { SECTION_COPY } from "@/lib/sections";
import { cn } from "@/lib/utils";

const SPRING = { type: "spring", bounce: 0.18, duration: 0.5 } as const;

/** Arrow / Home / End navigation for a row of tabs or radios with a roving tabindex. */
function onArrowKeys<T>(e: React.KeyboardEvent, values: T[], current: T, select: (v: T) => void, refs: React.RefObject<(HTMLButtonElement | null)[]>) {
  const i = values.indexOf(current);
  let next = -1;
  if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % values.length;
  else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + values.length) % values.length;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = values.length - 1;
  if (next < 0) return;
  e.preventDefault();
  select(values[next]);
  refs.current?.[next]?.focus();
}

const fmt = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString("ru-RU"));

const TABS: { key: Category; icon: typeof Code2; hint: string }[] = [
  { key: "it", icon: Code2, hint: "Разработка, QA, аналитика, DevOps" },
  { key: "design", icon: Palette, hint: "UI/UX, моушн, 3D, монтаж" },
];

/**
 * Big tactile IT / «Дизайн и креатив» switch at the top of the home page (page content, not the header).
 * `size="sm"` is the compact variant used on the analytics page.
 */
export function SectionSwitcher({
  value,
  onChange,
  counts,
  size = "lg",
  controls,
  idPrefix = "section",
  className,
}: {
  value: Category;
  onChange: (c: Category) => void;
  counts?: { it?: number; design?: number } | null;
  size?: "lg" | "sm";
  /** id of the panel the tabs control */
  controls?: string;
  idPrefix?: string;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const lg = size === "lg";
  return (
    <div
      role="tablist"
      aria-label="Раздел"
      data-section={value}
      className={cn(
        "relative grid grid-cols-2 gap-1 rounded-2xl border bg-card/70 p-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)] backdrop-blur-xl dark:bg-card/60",
        lg ? "w-full sm:inline-grid sm:w-auto sm:min-w-[460px]" : "inline-grid gap-0.5 rounded-[10px] p-0.5",
        className,
      )}
    >
      {TABS.map((t, i) => {
        const active = value === t.key;
        const count = counts?.[t.key];
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${idPrefix}-tab-${t.key}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={controls}
            tabIndex={active ? 0 : -1}
            onClick={() => !active && onChange(t.key)}
            onKeyDown={(e) =>
              onArrowKeys(
                e,
                TABS.map((x) => x.key),
                value,
                (v) => v !== value && onChange(v),
                refs,
              )
            }
            className={cn(
              "group relative flex min-w-0 cursor-pointer items-center justify-center gap-2.5 rounded-xl text-left outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring",
              lg ? "min-h-[52px] px-3 sm:min-h-14 sm:justify-start sm:px-4" : "h-8 rounded-lg px-3",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`${idPrefix}-pill`}
                transition={SPRING}
                className={cn("absolute inset-0 rounded-xl bg-elevated shadow-[0_6px_24px_-10px_var(--glow),0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-border-strong", !lg && "rounded-lg")}
              >
                {/* gradient hairline + wash in the section colors */}
                <span aria-hidden className={cn("absolute inset-0 rounded-[inherit] opacity-[0.09] bg-section transition-[background-image] duration-500")} />
                <span aria-hidden className="absolute inset-x-4 -bottom-px h-px bg-section opacity-70" />
              </motion.span>
            )}
            <span
              aria-hidden
              className={cn(
                "relative grid shrink-0 place-items-center transition-all duration-300",
                lg ? "h-9 w-9 rounded-[10px]" : "h-5 w-5 rounded-md",
                lg && (active ? "bg-section text-white shadow-[0_4px_14px_-4px_var(--glow)]" : "bg-muted ring-1 ring-inset ring-border group-hover:ring-border-strong"),
              )}
            >
              <Icon className={lg ? "h-[18px] w-[18px]" : "h-4 w-4"} strokeWidth={2.1} />
            </span>
            <span className="relative min-w-0">
              <span className={cn("flex items-center gap-2 font-semibold tracking-tight", lg ? "text-[15px] sm:text-[15.5px]" : "text-[13px]")}>
                <span className="truncate">
                  {lg ? (
                    <>
                      <span className="sm:hidden">{SECTION_COPY[t.key].short}</span>
                      <span className="hidden sm:inline">{SECTION_COPY[t.key].label}</span>
                    </>
                  ) : (
                    SECTION_COPY[t.key].short
                  )}
                </span>
                {count != null && count > 0 && (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums transition-colors",
                      active ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {fmt(count)}
                  </span>
                )}
              </span>
              {lg && <span className="hidden truncate text-[11.5px] font-normal text-muted-foreground sm:block">{t.hint}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const KINDS: { key: Kind | "all"; label: string; icon: typeof Layers3 }[] = [
  { key: "all", label: "Все", icon: Layers3 },
  { key: "job", label: "Вакансии", icon: Briefcase },
  { key: "project", label: "Проекты", icon: Sparkles },
];

/** Compact «Все / Вакансии · N / Проекты · N» toggle shown inside the design section. */
export function KindToggle({
  value,
  onChange,
  counts,
  className,
}: {
  value: Kind | undefined;
  onChange: (k: Kind | undefined) => void;
  counts?: { job?: number; project?: number; all?: number } | null;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = value ?? "all";
  const select = (k: Kind | "all") => k !== current && onChange(k === "all" ? undefined : k);
  return (
    <div role="radiogroup" aria-label="Тип предложений" className={cn("inline-flex max-w-full items-center gap-0.5 rounded-full border bg-card/70 p-1 backdrop-blur-xl dark:bg-card/60", className)}>
      {KINDS.map((k, i) => {
        const active = current === k.key;
        const n = counts?.[k.key];
        const Icon = k.icon;
        return (
          <button
            key={k.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => select(k.key)}
            onKeyDown={(e) =>
              onArrowKeys(
                e,
                KINDS.map((x) => x.key),
                current,
                select,
                refs,
              )
            }
            className={cn(
              "relative inline-flex h-10 min-w-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:h-8",
              active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && <motion.span layoutId="kind-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-primary shadow-[0_4px_16px_-6px_var(--glow)]" />}
            <Icon className="relative h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="relative">{k.label}</span>
            {n != null && n > 0 && (
              <span className={cn("relative tabular-nums", active ? "opacity-85" : "text-muted-foreground/80")}>
                <span aria-hidden>·</span> {fmt(n)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
