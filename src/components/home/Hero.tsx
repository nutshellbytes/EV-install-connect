"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Zap } from "lucide-react";
import {
  InstallerSearch,
  type SearchSuggestionCity,
  type SearchSuggestionOption,
} from "@/components/home/InstallerSearch";
import { cn } from "@/lib/utils/cn";

export interface DnoCityLookup {
  slug: string;
  name: string;
  dnoName: string;
  dnoNote?: string;
  postcodeAreas: string[];
}

interface HeroProps {
  cities: SearchSuggestionCity[];
  services: SearchSuggestionOption[];
  dnoLookup: DnoCityLookup[];
}

const QUICK_POSTCODES = [
  { code: "SW1A", citySlug: "london" },
  { code: "M1", citySlug: "manchester" },
  { code: "B1", citySlug: "birmingham" },
  { code: "RG1", citySlug: "reading" },
  { code: "LS1", citySlug: "leeds" },
  { code: "EH1", citySlug: "edinburgh" },
  { code: "CF10", citySlug: "cardiff" },
  { code: "BT1", citySlug: "belfast" },
] as const;

const PHOTO_SCENES = [
  {
    id: "home",
    label: "7kW Home & Solar",
    src: "/images/hero-residential-uk.webp",
    srcSet:
      "/images/hero-residential-uk-sm.webp 820w, /images/hero-residential-uk.webp 1120w",
    alt: "Residential EV wallbox charger neatly installed on a British brick home driveway next to an electric vehicle",
  },
  {
    id: "workplace",
    label: "22kW Workplace",
    src: "/images/commercial-workplace-uk.webp",
    srcSet:
      "/images/commercial-workplace-uk-sm.webp 820w, /images/commercial-workplace-uk.webp 1120w",
    alt: "Dual-socket commercial EV pedestal chargers installed along a modern UK workplace car park",
  },
] as const;

const VERIFICATION_CHECKS = [
  {
    label: "Claimed",
    detail:
      "Confirms the electrical business representative has verified ownership of the profile.",
  },
  {
    label: "Registered",
    detail:
      "Checks UK active company status and trading details against public records.",
  },
  {
    label: "NICEIC / OZEV",
    detail:
      "Independently cross-checked against official NICEIC, NAPIT, ECA, SELECT, or OZEV registers.",
  },
  {
    label: "Confirmed",
    detail:
      "Direct phone, email, and postcode coverage areas confirmed for quote routing.",
  },
] as const;

export function Hero({ cities, services, dnoLookup }: HeroProps) {
  const [selectedSlug, setSelectedSlug] = React.useState<string>("london");
  const [sceneId, setSceneId] = React.useState<"home" | "workplace">("home");
  const [activeCheck, setActiveCheck] = React.useState<string | null>(null);

  const activeDno =
    dnoLookup.find((c) => c.slug === selectedSlug) ?? dnoLookup[0] ?? null;

  const activeScene =
    PHOTO_SCENES.find((s) => s.id === sceneId) ?? PHOTO_SCENES[0];

  const activeCheckDetail =
    VERIFICATION_CHECKS.find((c) => c.label === activeCheck)?.detail ??
    "Every listing separates ownership, registration, scheme status, and contact checks.";

  return (
    <section className="border-b border-border bg-white pb-14 pt-10 sm:pb-18 sm:pt-14 lg:pb-20 lg:pt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Editorial Typographic Stage */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h1 className="text-[2rem] font-bold leading-[1.06] tracking-[-0.04em] text-obsidian sm:text-[3.5rem] sm:leading-[1.02] lg:text-[4.35rem] lg:leading-[1.01]">
              Find Trusted EV Charger Installers Near You
            </h1>
          </div>

          <div className="lg:col-span-4 lg:pb-1">
            <p className="text-base leading-relaxed text-ink/75">
              Compare local UK electrical contractors by postcode coverage,
              charger brand expertise, and independently checked qualifications.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold">
              <Link
                href="/request-a-quote"
                className="inline-flex items-center gap-1 text-obsidian underline decoration-teal decoration-2 underline-offset-4 transition-colors hover:text-brand"
              >
                Request free quotes
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/for-installers#register"
                className="text-muted transition-colors hover:text-obsidian"
              >
                List your business
              </Link>
            </div>
          </div>
        </div>

        {/* Sculpted Capsule Search Console */}
        <div className="relative z-30 mt-8 lg:mt-10">
          <InstallerSearch
            cities={cities}
            services={services}
            variant="capsule"
            onCityPreviewChange={setSelectedSlug}
          />
          <div className="no-scrollbar mt-3.5 flex flex-nowrap items-center gap-x-2 gap-y-2 overflow-x-auto px-1 pb-1 text-xs sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="shrink-0 text-muted">Jump to city:</span>
            {cities.slice(0, 9).map((c) => {
              const isPreviewed = activeDno?.slug === c.slug;
              return (
                <Link
                  key={c.slug}
                  href={`/ev-charger-installers/${c.slug}`}
                  onMouseEnter={() => setSelectedSlug(c.slug)}
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 font-medium ring-1 transition-colors",
                    isPreviewed
                      ? "bg-mint/55 text-obsidian ring-teal/60"
                      : "bg-canvas text-forest ring-border hover:bg-mint/55 hover:ring-teal"
                  )}
                >
                  {c.name}
                </Link>
              );
            })}
            {cities.length > 9 ? (
              <Link
                href="/ev-charger-installers"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-obsidian px-3 py-1 font-semibold text-aqua transition-colors hover:bg-forest"
              >
                <span>All {cities.length} UK hubs</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>

        {/* Gallery-Grade 3-Piece Asymmetric Palette Collage */}
        <div className="relative z-10 mt-10 grid gap-4 lg:grid-cols-12 lg:items-stretch">
          {/* Piece 1 (6 cols): Interactive Home ↔ Workplace UK Photography Switcher */}
          <div className="relative min-h-[260px] overflow-hidden rounded-[22px] border border-border bg-tint sm:min-h-[360px] lg:col-span-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={activeScene.id}
              src={activeScene.src}
              srcSet={activeScene.srcSet}
              sizes="(max-width: 1024px) 100vw, 50vw"
              alt={activeScene.alt}
              width={1120}
              height={630}
              fetchPriority={activeScene.id === "home" ? "high" : "auto"}
              decoding={activeScene.id === "home" ? "sync" : "async"}
              className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-200"
            />

            <div
              role="group"
              aria-label="Preview installation environment"
              className="absolute bottom-3 left-3 inline-flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1 rounded-2xl bg-white/95 p-1 text-[11px] font-semibold text-obsidian shadow-sm backdrop-blur-sm sm:bottom-4 sm:left-4 sm:rounded-full sm:text-xs"
            >
              {PHOTO_SCENES.map((scene) => {
                const active = scene.id === sceneId;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSceneId(scene.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors cursor-pointer",
                      active
                        ? "bg-obsidian text-white"
                        : "text-obsidian/75 hover:text-obsidian"
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        active ? "bg-aqua" : "bg-teal"
                      )}
                      aria-hidden="true"
                    />
                    <span>{scene.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Piece 2 (3 cols): Luminous #ADEED9 Mint Swiss-Poster Interactive DNO Card */}
          {activeDno ? (
            <div className="flex flex-col justify-between rounded-[22px] bg-mint p-6 text-obsidian lg:col-span-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-obsidian text-aqua">
                    <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-semibold text-obsidian/70">
                    UK DNO Lookup
                  </span>
                </div>

                <p className="mt-5 text-xs font-medium text-obsidian/75">
                  Select postcode prefix
                </p>
                <div
                  className="mt-2 flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Preview UK postcode DNO"
                >
                  {QUICK_POSTCODES.map((item) => {
                    const isActive = item.citySlug === activeDno.slug;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setSelectedSlug(item.citySlug)}
                        className={cn(
                          "rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                          isActive
                            ? "bg-obsidian text-aqua"
                            : "bg-white/75 text-obsidian hover:bg-white"
                        )}
                      >
                        {item.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 border-t border-obsidian/15 pt-4">
                <p className="text-[11px] font-medium text-obsidian/70">
                  {activeDno.name} network operator
                </p>
                <p className="mt-1 font-[family-name:var(--font-display)] text-lg font-bold leading-snug text-obsidian">
                  {activeDno.dnoName}
                </p>
                {activeDno.dnoNote ? (
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-obsidian/75">
                    {activeDno.dnoNote}
                  </p>
                ) : null}
                <Link
                  href={`/ev-charger-installers/${activeDno.slug}`}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-obsidian underline decoration-obsidian/40 underline-offset-4 hover:decoration-obsidian"
                >
                  See {activeDno.name} installers
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : null}

          {/* Piece 3 (3 cols): Stacked Warm #FFEDF3 Blush + Deep #051919 Obsidian Duo */}
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-1">
            {/* Warm #FFEDF3 Blush Interactive Verification Promise Tile */}
            <div
              onMouseLeave={() => setActiveCheck(null)}
              className="flex flex-col justify-between rounded-[22px] bg-blush p-5 text-obsidian"
            >
              <div>
                <p className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-obsidian">
                  4 checks.
                </p>
                <p className="mt-1 min-h-[2.5rem] text-xs leading-relaxed text-obsidian/75 transition-colors">
                  {activeCheckDetail}
                </p>
              </div>
              <ul className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold text-obsidian">
                {VERIFICATION_CHECKS.map((item) => {
                  const isFocused = activeCheck === item.label;
                  return (
                    <li key={item.label}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveCheck(item.label)}
                        onFocus={() => setActiveCheck(item.label)}
                        onClick={() =>
                          setActiveCheck((prev) =>
                            prev === item.label ? null : item.label
                          )
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors cursor-pointer",
                          isFocused
                            ? "bg-obsidian text-white"
                            : "bg-white text-obsidian hover:bg-white/80"
                        )}
                      >
                        <Check
                          className={cn(
                            "h-3 w-3",
                            isFocused ? "text-aqua" : "text-teal"
                          )}
                          aria-hidden="true"
                        />
                        {item.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Deep #051919 Obsidian + #56DFCF Aqua Workplace Tile */}
            <Link
              href="/installers?service=workplace-commercial-charging"
              className="group flex flex-col justify-between rounded-[22px] bg-obsidian p-5 text-white transition-colors hover:bg-forest"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full bg-aqua/15 px-2.5 py-0.5 text-[11px] font-semibold text-aqua">
                  Workplace &amp; Fleet
                </span>
                <ArrowUpRight
                  className="h-4 w-4 text-aqua transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-4">
                <p className="font-[family-name:var(--font-display)] text-base font-bold text-white">
                  Commercial car parks &amp; OZEV WCS
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  Three-phase load balancing and multi-bay AC/DC installers.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
