"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";

export interface FaqItem {
  question: string;
  answer: string;
}

export function HomeFaq({
  title = "Common questions",
  description,
  faqs,
}: {
  title?: string;
  description?: string;
  faqs: FaqItem[];
}) {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  return (
    <section className="bg-canvas">
      <div className="mx-auto max-w-7xl px-4 py-18 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-3xl font-bold tracking-[-0.035em] text-obsidian sm:text-4xl">
              {title}
            </h2>
            {description ? (
              <p className="mt-2.5 text-sm leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </div>

          <div className="divide-y divide-border border-y border-border lg:col-span-8">
            {faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left text-base font-bold text-obsidian transition-colors hover:text-brand cursor-pointer sm:text-lg"
                  >
                    <span>{faq.question}</span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-white text-obsidian">
                      {isOpen ? (
                        <Minus
                          className="h-3.5 w-3.5 text-teal"
                          aria-hidden="true"
                        />
                      ) : (
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                  {isOpen ? (
                    <div className="pb-5 pr-10 text-sm leading-relaxed text-ink/80 sm:text-base">
                      {faq.answer}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
