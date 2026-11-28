import type { Category, Kind, MetaFilters, VacancyCard } from "./types";
import { plural } from "./utils";

/** Copy of the two home sections. The IT one is the original site copy. */
export const SECTION_COPY: Record<Category, { label: string; short: string; heroTop: string; heroAccent: string; subtitle: string; suggestions: string[]; placeholder: string }> = {
  it: {
    label: "IT",
    short: "IT",
    heroTop: "Все IT-вакансии.",
    heroAccent: "Без дублей и воды.",
    subtitle: "Склеиваем дубли, выжимаем суть и показываем, насколько вакансия подходит вашему резюме.",
    suggestions: ["Python senior удалёнка", "React", "Go Kafka", "Data Engineer", "DevOps"],
    placeholder: "Должность или стек",
  },
  design: {
    label: "Дизайн и креатив",
    short: "Дизайн",
    heroTop: "Работа и проекты",
    heroAccent: "для дизайнеров и креаторов.",
    subtitle: "UI/UX, моушн, 3D, иллюстрация, монтаж — вакансии и фриланс-заказы в одной ленте.",
    suggestions: ["UI/UX Senior", "Моушн", "3D", "Брендинг", "Figma удалёнка"],
    placeholder: "Роль, инструмент или задача",
  },
};

export const isProject = (v: Pick<VacancyCard, "kind">) => v.kind === "project";
export const isDesign = (v: Pick<VacancyCard, "category">) => v.category === "design";

/** Switcher counts from `meta.sections` (undefined while unknown, so the UI can hide the number). */
export function sectionCounts(meta?: MetaFilters | null) {
  const s = meta?.sections;
  if (!s) return null;
  const job = s["design:job"] ?? 0;
  const project = s["design:project"] ?? 0;
  return { it: s["it:job"] ?? 0, design: job + project, designJob: job, designProject: project };
}

/** «вакансия / проект / предложение» for the active section and kind. */
export function itemNoun(n: number, category: Category | undefined, kind: Kind | undefined, cases: "nom" | "acc" = "nom") {
  if (kind === "project") return plural(n, "проект", "проекта", "проектов");
  if (category === "design" && !kind) return plural(n, "предложение", "предложения", "предложений");
  return cases === "acc" ? plural(n, "вакансию", "вакансии", "вакансий") : plural(n, "вакансия", "вакансии", "вакансий");
}

/** Subtle brand colors of design tools for the tag chips. Unknown tags fall back to the section accent. */
const TOOL_COLORS: Record<string, string> = {
  figma: "#a259ff",
  "ui/ux": "#ec4899",
  photoshop: "#31a8ff",
  illustrator: "#ff9a00",
  "after effects": "#9999ff",
  "premiere pro": "#d16bff",
  "davinci resolve": "#e2533c",
  blender: "#f5792a",
  "cinema 4d": "#3b82f6",
  spline: "#7c6cff",
  tilda: "#f97362",
  webflow: "#4353ff",
  framer: "#0099ff",
  midjourney: "#64748b",
  "motion design": "#f43f5e",
  брендинг: "#f59e0b",
  иллюстрация: "#14b8a6",
  типографика: "#8b5cf6",
  прототипирование: "#06b6d4",
  "дизайн-системы": "#6366f1",
};

export function toolColor(tag: string): string | null {
  return TOOL_COLORS[tag.trim().toLowerCase()] ?? null;
}
