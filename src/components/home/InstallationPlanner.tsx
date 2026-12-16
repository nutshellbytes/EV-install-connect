"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Building2, Home, KeyRound, Sun } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type ScenarioKey = "home" | "flat" | "solar" | "workplace";
type CableDistanceKey = "near" | "standard" | "long";

interface ScenarioSpec {
  id: ScenarioKey;
  label: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  serviceSlug: string;
  minPrice: number;
  maxPrice: number;
  grantAmount: number;
}

const SCENARIOS: ScenarioSpec[] = [
  {
    id: "home",
    label: "Home driveway",
    icon: Home,
    serviceSlug: "home-ev-charger-installation",
    minPrice: 850,
    maxPrice: 1150,
    grantAmount: 0,
  },
  {
    id: "flat",
    label: "Flat or rental",
    badge: "-£350 OZEV",
    icon: KeyRound,
    serviceSlug: "landlord-flat-charging",
    minPrice: 900,
    maxPrice: 1300,
    grantAmount: 350,
  },
  {
    id: "solar",
    label: "Solar PV home",
    icon: Sun,
    serviceSlug: "solar-ev-integration",
    minPrice: 980,
    maxPrice: 1360,
    grantAmount: 0,
  },
  {
    id: "workplace",
    label: "Workplace",
    badge: "WCS grant",
    icon: Building2,
    serviceSlug: "workplace-commercial-charging",
    minPrice: 1250,
    maxPrice: 2350,
    grantAmount: 350,
  },
];

const DISTANCES: Array<{
  id: CableDistanceKey;
  label: string;
  addMin: number;
  addMax: number;
}> = [
  { id: "near", label: "≤ 5m", addMin: 0, addMax: 0 },
  { id: "standard", label: "10m standard", addMin: 60, addMax: 120 },
  { id: "long", label: "18m+ long run", addMin: 190, addMax: 380 },
];

export function InstallationPlanner() {
  const [scenarioId, setScenarioId] = React.useState<ScenarioKey>("home");
  const [distanceId, setDistanceId] =
    React.useState<CableDistanceKey>("standard");
  const [annualMiles, setAnnualMiles] = React.useState<number>(8000);

  const active =
    SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0]!;
  const distance =
    DISTANCES.find((d) => d.id === distanceId) ?? DISTANCES[1]!;

  const estMin = Math.max(
    490,
    active.minPrice + distance.addMin - active.grantAmount
  );
  const estMax = Math.max(
    estMin + 200,
    active.maxPrice + distance.addMax - active.grantAmount
  );

  const annualKwh = annualMiles / 3.5;
  const homeRatePence = scenarioId === "solar" ? 5 : 7.5;
  const homeAnnualCost = Math.round((annualKwh * homeRatePence) / 100);
  const publicAnnualCost = Math.round((annualKwh * 72) / 100);
  const annualSavings = Math.max(150, publicAnnualCost - homeAnnualCost);
  const paybackMonths = Math.max(
    4,
    Math.min(36, Math.round(((estMin + estMax) / 2 / annualSavings) * 12))
  );

  const quoteParams = new URLSearchParams();
  quoteParams.set(
    "installationType",
    scenarioId === "home"
      ? "home-ev-charger"
      : scenarioId === "flat"
        ? "landlord-flat"
        : scenarioId === "solar"
          ? "solar-ev-integration"
          : "workplace-commercial"
  );
  quoteParams.set(
    "notes",
    `${active.label}, ${distance.label} cable run (~${annualMiles.toLocaleString("en-GB")} miles/yr).`
  );

  return (
    <section
      id="installation-planner"
      aria-labelledby="planner-heading"
      className="scroll-mt-16 bg-obsidian py-22 text-white lg:py-28"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Dramatic Centered Typographic Stage */}
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="planner-heading"
            className="text-3xl font-bold leading-[1.05] tracking-[-0.04em] text-white sm:text-5xl lg:text-[3.4rem]"
          >
            Know the cost before anyone visits your driveway.
          </h2>
          <p className="mt-4 text-base text-white/70 sm:text-lg">
            Hardware, cabling, BS 7671 certification, and DNO notification
            included.
          </p>
        </div>

        {/* Centered Scenario Pill Dock */}
        <div className="mt-10 flex justify-center">
          <div
            className="inline-flex flex-wrap justify-center gap-1.5 rounded-3xl border border-white/12 bg-forest/70 p-1.5 sm:rounded-full"
            role="tablist"
            aria-label="Property installation type"
          >
            {SCENARIOS.map((s) => {
              const Icon = s.icon;
              const isSelected = scenarioId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setScenarioId(s.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer",
                    isSelected
                      ? "bg-aqua text-obsidian"
                      : "text-white/75 hover:text-white"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{s.label}</span>
                  {s.badge ? (
                    <span
                      className={cn(
                        "relative z-10 rounded-full px-2 py-0.5 text-[10px]",
                        isSelected
                          ? "bg-obsidian text-aqua"
                          : "bg-mint/20 text-mint"
                      )}
                    >
                      {s.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Single Sculptural Configurator Card */}
        <div className="mt-8 overflow-hidden rounded-[28px] border border-white/12 bg-forest/50 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.55)]">
          <div className="grid lg:grid-cols-12">
            {/* Left Minimal Tactile Sliders (6 cols) */}
            <div className="flex flex-col justify-between space-y-8 p-7 sm:p-10 lg:col-span-6">
              <div>
                <p className="text-xs font-bold text-mint">
                  Cable distance from fuse box
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {DISTANCES.map((d) => {
                    const activeDist = distanceId === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDistanceId(d.id)}
                        className={cn(
                          "rounded-2xl border py-3 text-center text-xs font-bold transition-colors cursor-pointer",
                          activeDist
                            ? "border-aqua bg-white/[0.12] text-white"
                            : "border-white/10 bg-obsidian/50 text-white/65 hover:border-white/25 hover:text-white"
                        )}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="annual-miles-slider"
                    className="font-bold text-mint"
                  >
                    Annual EV driving
                  </label>
                  <span className="rounded-full bg-white/10 px-3 py-1 font-bold text-aqua tabular-nums">
                    {annualMiles.toLocaleString("en-GB")} miles / yr
                  </span>
                </div>
                <input
                  id="annual-miles-slider"
                  type="range"
                  min={3000}
                  max={20000}
                  step={1000}
                  value={annualMiles}
                  onChange={(e) => setAnnualMiles(Number(e.target.value))}
                  className="mt-4 h-2 w-full appearance-none rounded-full bg-white/15 accent-aqua cursor-pointer"
                />
                <div className="mt-2 flex justify-between text-[11px] text-white/45 tabular-nums">
                  <span>3,000 mi</span>
                  <span>10,000 mi</span>
                  <span>20,000 mi</span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-obsidian/65 px-4 py-3.5 text-xs">
                <span className="text-white/70">
                  Home off-peak (~£{homeAnnualCost}/yr) vs public (~£
                  {publicAnnualCost.toLocaleString("en-GB")}/yr)
                </span>
                <span className="shrink-0 font-bold text-aqua tabular-nums">
                  ~{paybackMonths} mo payback
                </span>
              </div>
            </div>

            {/* Right Bold #ADEED9 Mint Poster Readout (6 cols) */}
            <div className="flex flex-col justify-between bg-mint p-7 text-obsidian sm:p-10 lg:col-span-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-obsidian/70">
                    UK guide price ({scenarioId === "workplace" ? "per socket" : "supplied & fitted"})
                  </span>
                  {active.grantAmount > 0 ? (
                    <span className="rounded-full bg-obsidian px-2.5 py-1 text-[10px] font-bold text-aqua">
                      -£{active.grantAmount} OZEV included
                    </span>
                  ) : null}
                </div>

                <p className="mt-4 font-[family-name:var(--font-display)] text-5xl font-bold leading-none tracking-[-0.045em] text-obsidian tabular-nums sm:text-[3.5rem]">
                  £{estMin.toLocaleString("en-GB")}&ndash;£
                  {estMax.toLocaleString("en-GB")}
                </p>

                <p className="mt-4 inline-flex items-center rounded-full bg-white/85 px-3.5 py-1.5 text-xs font-bold text-obsidian tabular-nums">
                  Saves ~£{annualSavings.toLocaleString("en-GB")}/year vs public
                  rapid charging
                </p>
              </div>

              <div className="mt-8">
                <Link
                  href={`/request-a-quote?${quoteParams.toString()}`}
                  className="group inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-obsidian px-6 text-sm font-bold text-white transition-colors hover:bg-forest"
                >
                  <span>Get 3 local quotes for this setup</span>
                  <ArrowUpRight
                    className="h-4 w-4 text-aqua transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
