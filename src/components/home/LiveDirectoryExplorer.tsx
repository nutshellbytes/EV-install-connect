"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  ShieldCheck,
  Zap,
} from "lucide-react";
import type { InstallerRecord } from "@/types/installer";
import { getBrandBySlug } from "@/lib/data/catalog";
import { CompanyAvatar } from "@/components/directory/CompanyAvatar";
import { CompareToggleButton } from "@/components/directory/CompareToggleButton";
import { cn } from "@/lib/utils/cn";

export interface ExplorerCityOption {
  slug: string;
  name: string;
  region: string;
  dnoName: string;
  dnoNote: string;
  postcodeAreas: string[];
  count: number;
}

interface LiveDirectoryExplorerProps {
  installers: InstallerRecord[];
  totalInstallersCount?: number;
  cities: ExplorerCityOption[];
}

export function LiveDirectoryExplorer({
  installers,
  totalInstallersCount,
  cities,
}: LiveDirectoryExplorerProps) {
  const [activeSlug, setActiveSlug] = React.useState<string>(
    cities[0]?.slug ?? "london"
  );
  const [cityCache, setCityCache] = React.useState<
    Record<string, InstallerRecord[]>
  >(() => {
    const map: Record<string, InstallerRecord[]> = {};
    for (const inst of installers) {
      if (!map[inst.citySlug]) map[inst.citySlug] = [];
      map[inst.citySlug]!.push(inst);
    }
    return map;
  });
  const [loadingCity, setLoadingCity] = React.useState<string | null>(null);
  const [showAllCities, setShowAllCities] = React.useState(false);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);
  const scrollerRef = React.useRef<HTMLDivElement>(null);

  const updateScrollState = React.useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  React.useEffect(() => {
    if (showAllCities) return;
    updateScrollState();
    const el = scrollerRef.current;
    if (!el) return;
    const onResize = () => updateScrollState();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [showAllCities, cities.length, updateScrollState]);

  function scrollRail(direction: "left" | "right") {
    const el = scrollerRef.current;
    if (!el) return;
    const amount = Math.max(260, Math.round(el.clientWidth * 0.65));
    el.scrollBy({
      left: direction === "left" ? -amount : amount,
      behavior: "smooth",
    });
  }

  function handleSelectCity(slug: string, buttonEl?: HTMLButtonElement | null) {
    setActiveSlug(slug);
    if (!showAllCities && buttonEl) {
      buttonEl.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
    if (!cityCache[slug]) {
      setLoadingCity(slug);
      fetch(`/api/installers/search?city=${encodeURIComponent(slug)}&limit=4`)
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{ items?: InstallerRecord[] }>)
            : null
        )
        .then((data) => {
          if (data?.items) {
            setCityCache((prev) => ({ ...prev, [slug]: data.items! }));
          }
        })
        .catch(() => {
          // keep empty fallback on network failure
        })
        .finally(() => {
          setLoadingCity((cur) => (cur === slug ? null : cur));
        });
    }
  }

  const activeCity =
    cities.find((c) => c.slug === activeSlug) ?? cities[0] ?? null;

  const cityInstallers = React.useMemo(() => {
    if (!activeCity) return installers.slice(0, 4);
    const matches = cityCache[activeCity.slug] ?? [];
    return [...matches]
      .sort((a, b) => {
        const score = (x: InstallerRecord) =>
          (x.verification.certificationIndependentlyVerified ? 8 : 0) +
          (x.contact.websiteUrl ? 4 : 0) +
          (x.contact.emailDisplay ? 2 : 0) +
          (x.contact.phoneDisplay ? 1 : 0);
        return score(b) - score(a);
      })
      .slice(0, 4);
  }, [installers, cityCache, activeCity]);

  const grandTotal = totalInstallersCount ?? installers.length;

  if (!activeCity) return null;

  const previewPostcodes = activeCity.postcodeAreas.slice(0, 8);
  const extraPostcodes = Math.max(
    0,
    activeCity.postcodeAreas.length - previewPostcodes.length
  );

  return (
    <section
      id="explore-installers"
      aria-labelledby="explore-installers-heading"
      className="scroll-mt-16 border-b border-border bg-white py-14 sm:py-20 lg:py-26"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Bold Editorial Header + Spring City Hub Switcher */}
        <div className="flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h2
              id="explore-installers-heading"
              className="text-2xl font-bold leading-[1.08] tracking-[-0.035em] text-obsidian sm:text-4xl lg:text-5xl"
            >
              Explore UK coverage by city.
            </h2>
          </div>

          <Link
            href="/installers"
            className="inline-flex w-fit items-center gap-1 text-xs font-bold text-obsidian underline decoration-teal decoration-2 underline-offset-4 transition-colors hover:text-brand"
          >
            <span>
              {grandTotal > 0
                ? `Open full ${grandTotal.toLocaleString("en-GB")}-installer directory`
                : "Open UK installer directory"}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Clean Scrollbar-Free UK City Hub Switcher with Desktop Arrow Controls + Expand Toggle */}
        <div
          className={cn(
            "mt-6 flex gap-2 sm:mt-8 sm:gap-2.5",
            showAllCities ? "items-start" : "items-center"
          )}
        >
          <div className="relative min-w-0 flex-1">
            {!showAllCities && canScrollLeft ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-white via-white/90 to-transparent sm:w-10"
              />
            ) : null}

            {!showAllCities && canScrollRight ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-white via-white/90 to-transparent sm:w-12"
              />
            ) : null}

            <div
              ref={scrollerRef}
              onScroll={updateScrollState}
              className={cn(
                "flex items-center gap-1.5 px-0.5 py-1.5 sm:gap-2",
                showAllCities
                  ? "flex-wrap"
                  : "no-scrollbar overflow-x-auto scroll-smooth"
              )}
              role="tablist"
              aria-label="Select a UK city hub"
            >
              {cities.map((c) => {
                const isActive = c.slug === activeCity.slug;
                return (
                  <button
                    key={c.slug}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={(e) => handleSelectCity(c.slug, e.currentTarget)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer sm:gap-2 sm:px-4 sm:py-2",
                      isActive
                        ? "border border-obsidian bg-obsidian text-aqua"
                        : "border border-border bg-canvas text-obsidian hover:border-obsidian/30 hover:bg-mint/45"
                    )}
                  >
                    <span>{c.name}</span>
                    <span
                      className={cn(
                        "text-[11px] tabular-nums",
                        isActive ? "text-white/70" : "text-muted"
                      )}
                    >
                      {c.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Crisp Navigation Arrows (sm+) + Show All Toggle */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!showAllCities ? (
              <>
                <button
                  type="button"
                  onClick={() => scrollRail("left")}
                  disabled={!canScrollLeft}
                  aria-label="Scroll UK cities left"
                  className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-obsidian transition-colors hover:border-obsidian hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-35 sm:inline-flex cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollRail("right")}
                  disabled={!canScrollRight}
                  aria-label="Scroll UK cities right"
                  className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-obsidian transition-colors hover:border-obsidian hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-35 sm:inline-flex cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : null}

            <button
              type="button"
              onClick={() => setShowAllCities((prev) => !prev)}
              aria-expanded={showAllCities}
              aria-label={showAllCities ? "Show compact city rail" : `Show all ${cities.length} UK cities`}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors sm:px-3.5 cursor-pointer",
                showAllCities
                  ? "border-obsidian bg-obsidian text-aqua"
                  : "border-border bg-canvas text-obsidian hover:border-obsidian hover:bg-white"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                {showAllCities ? "Less" : `All ${cities.length}`}
              </span>
            </button>
          </div>
        </div>

        {/* Swiss-Poster Split: Left Mint City DNO Poster (5 cols) + Right Magazine Contractor Roster (7 cols) */}
        <div
          key={activeCity.slug}
          className={cn(
            "mt-5 grid gap-4 transition-opacity duration-150 sm:mt-7 sm:gap-6 lg:grid-cols-12 lg:items-stretch",
            loadingCity === activeCity.slug && "opacity-75"
          )}
        >
            {/* Left (5 cols): Sculptural #ADEED9 Mint City & DNO Poster Card */}
            <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl bg-mint p-5 text-obsidian sm:rounded-[26px] sm:p-8 lg:col-span-5 lg:p-9">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-obsidian">
                    {activeCity.region}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-obsidian/75 tabular-nums">
                    <Zap className="h-3.5 w-3.5 fill-current text-teal" aria-hidden="true" />
                    {activeCity.postcodeAreas.length} postcode areas
                  </span>
                </div>

                <h3 className="mt-5 font-[family-name:var(--font-display)] text-3xl font-bold tracking-[-0.04em] text-obsidian sm:mt-6 sm:text-5xl">
                  {activeCity.name}
                </h3>

                <p className="mt-2 text-sm font-bold text-obsidian/80">
                  DNO: {activeCity.dnoName}
                </p>

                <p className="mt-2.5 text-sm leading-relaxed text-obsidian/80">
                  {activeCity.dnoNote}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5 sm:mt-5">
                  {previewPostcodes.map((pc) => (
                    <span
                      key={pc}
                      className="rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-bold text-obsidian tabular-nums"
                    >
                      {pc}
                    </span>
                  ))}
                  {extraPostcodes > 0 ? (
                    <span className="px-1.5 py-0.5 text-xs font-semibold text-obsidian/65 tabular-nums">
                      +{extraPostcodes} more
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 border-t border-obsidian/15 pt-5 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:pt-6">
                <Link
                  href={`/ev-charger-installers/${activeCity.slug}`}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-obsidian px-5 text-xs font-bold text-white transition-colors hover:bg-forest sm:w-auto"
                >
                  <span>Explore {activeCity.name} hub</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-aqua" aria-hidden="true" />
                </Link>
                <Link
                  href={`/request-a-quote?notes=${encodeURIComponent(`Location: ${activeCity.name} (${activeCity.dnoName}).`)}`}
                  className="inline-flex h-11 w-full items-center justify-center rounded-full bg-white/85 px-4 text-xs font-bold text-obsidian transition-colors hover:bg-white sm:w-auto"
                >
                  Get {activeCity.name} quotes
                </Link>
              </div>
            </div>

            {/* Right (7 cols): Clean Hairline Editorial Contractor Index */}
            <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-border bg-canvas/55 p-4 sm:rounded-[26px] sm:p-7 lg:col-span-7 lg:p-8">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5 text-xs sm:pb-4">
                  <span className="font-bold text-obsidian">
                    Local contractors covering {activeCity.name}
                  </span>
                  <span className="font-medium text-muted tabular-nums">
                    {activeCity.count > cityInstallers.length
                      ? `Top ${cityInstallers.length} of ${activeCity.count.toLocaleString("en-GB")} listed`
                      : `${activeCity.count.toLocaleString("en-GB")} listed`}
                  </span>
                </div>

                {cityInstallers.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-base font-bold text-obsidian">
                      Onboarding verified {activeCity.name} installers
                    </p>
                    <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted">
                      Submit a quote request for your {activeCity.name} postcode
                      and our team will check coverage, or register your UK
                      electrical business for a free listing.
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                      <Link
                        href={`/request-a-quote?notes=${encodeURIComponent(`Location: ${activeCity.name} (${activeCity.dnoName}).`)}`}
                        className="inline-flex h-10 items-center rounded-full bg-obsidian px-4 text-xs font-bold text-white transition-colors hover:bg-forest"
                      >
                        Request {activeCity.name} quotes
                      </Link>
                      <Link
                        href="/for-installers#register"
                        className="inline-flex h-10 items-center rounded-full border border-border-strong bg-white px-4 text-xs font-bold text-obsidian transition-colors hover:border-obsidian"
                      >
                        List your business
                      </Link>
                    </div>
                  </div>
                ) : (
                <ul className="divide-y divide-border">
                  {cityInstallers.map((installer) => {
                    const verified =
                      installer.verification.certificationIndependentlyVerified;
                    const cleanName = installer.name.replace(
                      " (Demo Listing)",
                      ""
                    );
                    const schemes = installer.certifications
                      .slice(0, 2)
                      .map((c) => c.code)
                      .join(" · ");
                    const brands = installer.chargerBrands
                      .slice(0, 3)
                      .map((b) => getBrandBySlug(b)?.name)
                      .filter(Boolean)
                      .join(", ");

                    return (
                      <li
                        key={installer.id}
                        className="group flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center sm:gap-4 sm:py-5"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                          <Link
                            href={`/installers/${installer.slug}`}
                            aria-label={cleanName}
                            className="shrink-0 transition-transform group-hover:scale-[1.04]"
                          >
                            <CompanyAvatar
                              name={cleanName}
                              monogram={installer.monogram}
                              websiteUrl={installer.contact.websiteUrl}
                              email={installer.contact.emailDisplay}
                              size="md"
                            />
                          </Link>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <Link
                                href={`/installers/${installer.slug}`}
                                className="max-w-full truncate text-base font-bold leading-snug tracking-tight text-obsidian transition-colors group-hover:text-brand sm:text-lg"
                              >
                                {cleanName}
                              </Link>
                              {verified ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mint/70 px-2 py-0.5 text-[10px] font-bold text-obsidian sm:px-2.5 sm:text-[11px]">
                                  <ShieldCheck
                                    className="h-3 w-3 text-teal"
                                    aria-hidden="true"
                                  />
                                  {schemes || "Verified"}
                                </span>
                              ) : installer.verification.companyClaimed ? (
                                <span className="shrink-0 rounded-full bg-blush px-2 py-0.5 text-[10px] font-bold text-obsidian sm:px-2.5 sm:text-[11px]">
                                  Claimed
                                </span>
                              ) : (
                                <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[10px] font-semibold text-muted ring-1 ring-border sm:px-2.5 sm:text-[11px]">
                                  Unclaimed
                                </span>
                              )}
                            </div>

                            <p className="mt-1 truncate text-xs text-muted">
                              {brands ? <>{brands} &middot; </> : null}Postcodes{" "}
                              <span className="font-semibold text-obsidian/75 tabular-nums">
                                {installer.postcodeAreas.slice(0, 4).join(", ")}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center justify-between gap-2 pl-15 sm:justify-end sm:pl-0">
                          <CompareToggleButton
                            installer={installer}
                            compact
                            className="rounded-full px-3 py-1.5"
                          />
                          <Link
                            href={`/installers/${installer.slug}`}
                            aria-label={`View ${cleanName} profile`}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-border bg-white px-3 text-xs font-bold text-obsidian transition-colors group-hover:border-obsidian group-hover:bg-obsidian group-hover:text-aqua sm:w-9 sm:bg-canvas sm:px-0"
                          >
                            <span className="sm:hidden">Profile</span>
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs">
                <span className="text-muted">
                  Shortlist up to 3 contractors to compare side-by-side.
                </span>
                <Link
                  href={`/installers?city=${activeCity.slug}`}
                  className="inline-flex items-center gap-1 font-bold text-obsidian underline decoration-teal decoration-2 underline-offset-4 hover:text-brand"
                >
                  <span>
                    {activeCity.count > cityInstallers.length
                      ? `View all ${activeCity.count.toLocaleString("en-GB")} ${activeCity.name} installers`
                      : `Filter ${activeCity.name} directory`}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
      </div>
    </section>
  );
}
