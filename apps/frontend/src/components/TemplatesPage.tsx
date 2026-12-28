"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { fetchCategories, type Category } from "@/lib/categories-store";
import { getTemplateIndex } from "@/lib/template-storage";
import { TemplateCard, useOpenTemplate, type TemplateSummary } from "@/components/TemplateCard";

type Group = { category: Category; templates: TemplateSummary[] };

const groupByProduct = (categories: Category[], templates: TemplateSummary[]): Group[] =>
  categories
    .map((category) => ({ category, templates: templates.filter((t) => t.categoryId === category.id) }))
    .filter((group) => group.templates.length > 0);

interface TemplatesPageProps {
  /** Sent with the page by the server; null means the server could not get them, so load them here. */
  initialCategories: Category[] | null;
  initialTemplates: TemplateSummary[] | null;
}

/** Every template on one page, grouped by product. */
export function TemplatesPage({ initialCategories, initialTemplates }: TemplatesPageProps) {
  const openTemplate = useOpenTemplate();
  const [groups, setGroups] = useState<Group[] | null>(() =>
    initialCategories && initialTemplates ? groupByProduct(initialCategories, initialTemplates) : null,
  );

  useEffect(() => {
    if (initialCategories && initialTemplates) return;
    let active = true;
    Promise.all([fetchCategories(), getTemplateIndex()]).then(([categories, templates]) => {
      if (!active) return;
      setGroups(groupByProduct(categories, templates));
    });
    return () => {
      active = false;
    };
  }, [initialCategories, initialTemplates]);

  return (
    <div className="min-h-screen bg-[#E8F1F8] pb-20">
      <div className="container mx-auto px-4 pt-8">
        <header className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-light tracking-tight text-[#1C75BC] lg:text-5xl">
            Browse our <span className="font-extrabold">templates</span>
          </h1>
          <p className="mt-4 text-balance text-lg leading-relaxed text-slate-600">
            Click any design to start. You can change the photos and words, and choose your quantity at the end.
          </p>
        </header>

        {groups === null ? (
          <div className="flex justify-center py-32" role="status" aria-label="Loading templates">
            <div className="h-10 w-10 animate-spin rounded-full border-3 border-[#1C75BC] border-t-transparent" />
          </div>
        ) : groups.length === 0 ? (
          <p className="py-24 text-center text-lg text-slate-600">
            The templates did not load. Please refresh the page to try again.
          </p>
        ) : (
          <>
            <nav aria-label="Template categories" className="mt-10 flex flex-wrap justify-center gap-3">
              {groups.map(({ category }) => (
                <a
                  key={category.id}
                  href={`#${category.id}`}
                  className="rounded-full border border-[#1C75BC]/40 px-5 py-2.5 font-semibold text-[#1C75BC] transition-colors hover:bg-[#1C75BC] hover:text-white"
                >
                  {category.name}
                </a>
              ))}
            </nav>
            {groups.map(({ category, templates }) => (
              <section key={category.id} id={category.id} className="scroll-mt-8 pt-16">
                <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-[#1C75BC]/25 pb-4">
                  <h2 className="text-3xl font-extrabold tracking-tight text-[#1C75BC]">{category.name}</h2>
                  <Link
                    href={`/pricing?type=${category.slug || category.id}`}
                    className="font-semibold text-[#1C75BC] underline-offset-4 hover:underline"
                  >
                    Sizes and prices
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 lg:grid-cols-5">
                  {templates.map((template) => (
                    <TemplateCard
                      key={template.id}
                      template={template}
                      onSelect={() => openTemplate(template.id, category.id, category.name)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}

        <div className="mt-20 text-center">
          <Link href="/" className="inline-flex items-center gap-2 font-semibold text-[#1C75BC] underline-offset-4 hover:underline">
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
