import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Check, Zap } from "lucide-react";
import {
  getCityBySlug,
  isCityIndexable,
  searchInstallers,
} from "@/lib/data/repository";
import { UK_CITIES } from "@/lib/data/locations";
import { buildFaqJsonLd } from "@/lib/seo/jsonld";
import { formatIsoDateUk } from "@/lib/utils/postcode";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { CityInstallersList } from "@/components/directory/CityInstallersList";
import { HomeFaq } from "@/components/home/HomeFaq";

export const revalidate = 300;

interface CityPageProps {
  params: Promise<{ city: string }>;
}

export async function generateStaticParams() {
  return UK_CITIES.map((city) => ({ city: city.slug }));
}

export async function generateMetadata({
  params,
}: CityPageProps): Promise<Metadata> {
  const { city: slug } = await params;
  const city = await getCityBySlug(slug);
  if (!city) {
    return {
      title: "Location not found",
      robots: { index: false, follow: false },
    };
  }

  const [indexable, countResult] = await Promise.all([
    isCityIndexable(city),
    searchInstallers({ city: city.slug, page: 1, pageSize: 1 }),
  ]);

  const count = countResult.total;
  const candidateWithCount =
    count > 0
      ? `${city.name} EV Charger Installers (${count}+) | Free Quotes`
      : `EV Charger Installers in ${city.name} | Free Quotes`;
  const pageTitle =
    candidateWithCount.length <= 62
      ? candidateWithCount
      : `${city.name} EV Charger Installers | Compare & Quote`;

  const descriptionBase =
    count > 0
      ? `Compare ${count}+ EV charger installers in ${city.name} (${city.dnoName}). Check OZEV, NICEIC & NAPIT status, typical UK costs (£800–£1,250) & get up to 3 free quotes.`
      : city.metaDescription;
  const pageDescription =
    descriptionBase.length <= 165 ? descriptionBase : city.metaDescription;

  return {
    title: { absolute: pageTitle },
    description: pageDescription,
    alternates: {
      canonical: `/ev-charger-installers/${city.slug}`,
    },
    openGraph: {
      title: pageTitle,
      description: pageDescription,
      url: `/ev-charger-installers/${city.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: pageDescription,
    },
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: true },
  };
}

export default async function CityLandingPage({ params }: CityPageProps) {
  const { city: slug } = await params;
  const city = await getCityBySlug(slug);
  if (!city) {
    notFound();
  }

  const searchResult = await searchInstallers({
    city: city.slug,
    page: 1,
    pageSize: 24,
  });

  const nearbyCities = UK_CITIES.filter((c) =>
    city.nearbyCitySlugs.includes(c.slug)
  );

  return (
    <>
      {city.faqs.length > 0 ? (
        <JsonLd data={buildFaqJsonLd(city.faqs)} />
      ) : null}

      {/* White Swiss-Poster City Hero Stage */}
      <div className="border-b border-border bg-white pb-12 pt-8 sm:pb-16 sm:pt-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { name: "Home", href: "/" },
              { name: "UK Locations", href: "/ev-charger-installers" },
              { name: city.name, href: `/ev-charger-installers/${city.slug}` },
            ]}
          />

          <header className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-mint px-3 py-1 font-bold text-obsidian">
                  {city.region} &middot; {city.country}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-3 py-1 font-bold text-obsidian ring-1 ring-border">
                  <Zap className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  DNO: {city.dnoName}
                </span>
              </div>

              <h1 className="text-3xl font-bold leading-[1.03] tracking-[-0.04em] text-obsidian sm:text-5xl lg:text-[3.5rem]">
                {city.h1}
              </h1>
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink/80">
                {city.intro}
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 lg:col-span-4 lg:items-end">
              <Link
                href={`/request-a-quote?notes=${encodeURIComponent(`City hub enquiry: ${city.name} (${city.dnoName}).`)}`}
                rel="nofollow"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-obsidian px-6 text-sm font-bold text-white transition-colors hover:bg-forest"
              >
                <span>Get {city.name} quotes</span>
                <ArrowUpRight className="h-4 w-4 text-aqua" aria-hidden="true" />
              </Link>
              <p className="text-xs text-muted tabular-nums">
                Reviewed {formatIsoDateUk(city.lastReviewedAt)}
              </p>
            </div>
          </header>
        </div>
      </div>

      {/* Local Installer Listings */}
      <div className="border-b border-border bg-canvas py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <h2
              id="city-installers-heading"
              className="text-2xl font-bold tracking-[-0.03em] text-obsidian sm:text-3xl"
            >
              Contractors covering {city.name}
            </h2>
            <p className="text-xs font-bold text-muted tabular-nums">
              {searchResult.total.toLocaleString("en-GB")}{" "}
              {searchResult.total === 1 ? "contractor" : "contractors"} listed
            </p>
          </div>

          <CityInstallersList
            citySlug={city.slug}
            cityName={city.name}
            installers={searchResult.items}
            total={searchResult.total}
          />
        </div>
      </div>

      {/* Swiss-Poster Regional DNO (#ADEED9 Mint) + Local Guidance Split */}
      <div className="border-b border-border bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* Left Mint DNO Poster */}
            <div className="flex flex-col justify-between rounded-[26px] bg-mint p-7 text-obsidian sm:p-9 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-obsidian text-aqua">
                    <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold text-obsidian/70">
                    Regional Grid &amp; Postcodes
                  </span>
                </div>

                <p className="mt-6 text-xs font-bold text-obsidian/70">
                  Distribution Network Operator
                </p>
                <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold text-obsidian sm:text-3xl">
                  {city.dnoName}
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-obsidian/80">
                  {city.dnoNote}
                </p>
              </div>

              <div className="mt-8 border-t border-obsidian/15 pt-5">
                <p className="text-xs font-bold text-obsidian/70">
                  Covered postcode prefixes ({city.postcodeAreas.length})
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {city.postcodeAreas.map((pc) => (
                    <span
                      key={pc}
                      className="rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-bold text-obsidian tabular-nums"
                    >
                      {pc}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Local Considerations & Booking Checklist */}
            <div className="space-y-6 lg:col-span-7">
              <div className="rounded-[26px] border border-border bg-canvas p-7 sm:p-8">
                <h2 className="text-xl font-bold tracking-tight text-obsidian">
                  Local considerations in {city.name}
                </h2>
                <ul className="mt-4 space-y-3">
                  {city.localConsiderations.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-3 text-sm leading-relaxed text-ink/85"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-obsidian text-aqua">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[26px] bg-blush p-7 text-obsidian sm:p-8">
                <h2 className="text-xl font-bold tracking-tight text-obsidian">
                  Checklist before booking a quote
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {city.customerGuidance.map((tip) => (
                    <li
                      key={tip}
                      className="flex items-start gap-3 text-sm leading-relaxed text-obsidian/85"
                    >
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-obsidian"
                        aria-hidden="true"
                      />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Nearby Hubs */}
          {nearbyCities.length > 0 ? (
            <div className="mt-14 border-t border-border pt-10">
              <h2 className="text-xl font-bold text-obsidian">
                Nearby UK coverage hubs
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {nearbyCities.map((nearby) => (
                  <Link
                    key={nearby.slug}
                    href={`/ev-charger-installers/${nearby.slug}`}
                    className="group flex items-center justify-between rounded-[22px] border border-border bg-canvas p-5 transition-colors hover:border-obsidian hover:bg-white"
                  >
                    <div>
                      <p className="text-base font-bold text-obsidian">
                        {nearby.name}
                      </p>
                      <p className="text-xs text-muted">{nearby.dnoName}</p>
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-obsidian ring-1 ring-border transition-colors group-hover:bg-obsidian group-hover:text-aqua">
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {city.faqs.length > 0 ? (
        <HomeFaq
          title={`${city.name} EV charger FAQs`}
          description={`Common questions about home and workplace EV charger installations in ${city.name}.`}
          faqs={city.faqs}
        />
      ) : null}
    </>
  );
}
