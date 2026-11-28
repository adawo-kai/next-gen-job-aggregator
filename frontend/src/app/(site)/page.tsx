import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Ghost, Layers, ListChecks, Send, Sparkles, Target } from "lucide-react";
import { SearchPage } from "@/components/search/search-page";
import { HomeHero } from "@/components/search/home-hero";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL, BOT_URL } from "@/lib/site";
import { jsonLdString } from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} — ${SITE_TAGLINE}: Habr Карьера, GeekJob, DevKG и Telegram в одной ленте` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

const FEATURES = [
  { icon: Layers, title: "Без дублей", text: "Одна и та же вакансия с разных площадок склеивается в одну карточку со ссылками на все оригиналы." },
  { icon: Sparkles, title: "Коротко о вакансии", text: "Что делать, что требуют и какие условия — в трёх блоках, без «дружного коллектива» и воды." },
  { icon: Target, title: "Совпадение с резюме", text: "Загрузите резюме: для каждой вакансии посчитаем процент совпадения и подскажем, что подтянуть." },
  { icon: Ghost, title: "Вечные вакансии", text: "Подсвечиваем объявления, которые месяцами перевыкладывают без найма, и тревожные признаки в тексте." },
  { icon: ListChecks, title: "Трекер откликов", text: "Канбан откликов от «Сохранено» до оффера с заметками и напоминаниями написать HR." },
  { icon: Send, title: "Telegram-бот", text: "Мгновенные уведомления о подходящих вакансиях и мини-приложение прямо в Telegram." },
];

/** Server-rendered while the interactive search hydrates: the same switcher + hero (crawlers see the heading)
    and the search bar's footprint (no layout shift). */
function SearchFallback() {
  return (
    <div data-section="it">
      <HomeHero category="it" />
      <div className="pb-8 sm:pb-10">
        <div className="mx-auto mt-5 h-[58px] max-w-2xl rounded-2xl border border-border-strong bg-elevated/95 sm:mt-8" />
      </div>
    </div>
  );
}

const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: "ru",
  description: SITE_DESCRIPTION,
  potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/?q={search_term_string}`, "query-input": "required name=search_term_string" },
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(websiteLd) }} />
      {/* target of the «Перейти к вакансиям» skip link */}
      <div id="vacancies" tabIndex={-1} className="scroll-mt-16 outline-none">
        <Suspense fallback={<SearchFallback />}>
          <SearchPage />
        </Suspense>
      </div>

      <section aria-labelledby="how" className="mt-16 border-t pt-10">
        <h2 id="how" className="text-xl font-semibold tracking-tight sm:text-2xl">
          Как JobRadar помогает искать работу в IT
        </h2>
        <p className="mt-2 max-w-3xl text-[14.5px] leading-relaxed text-muted-foreground">
          {SITE_NAME} — бесплатный агрегатор IT-вакансий. Мы не работодатель и не кадровое агентство: каждая карточка ведёт на оригинальное объявление, а отклик вы отправляете напрямую компании.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border bg-card/60 p-5">
              <f.icon className="h-5 w-5 text-primary" />
              <h3 className="mt-3 text-[15px] font-semibold">{f.title}</h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-[13.5px] text-muted-foreground">
          Смотрите{" "}
          <Link href="/analytics" className="font-medium text-foreground underline-offset-4 hover:underline">
            аналитику IT-рынка
          </Link>{" "}
          — зарплаты по грейдам и самые востребованные навыки, или{" "}
          <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline-offset-4 hover:underline">
            откройте бота в Telegram
          </a>
          .
        </p>
      </section>
    </>
  );
}
