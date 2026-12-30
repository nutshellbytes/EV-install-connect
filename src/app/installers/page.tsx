import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { searchInstallers } from "@/lib/data/repository";
import { UK_CITIES } from "@/lib/data/locations";
import type {
  BusinessSegment,
  ChargerBrandSlug,
  ServiceCategorySlug,
} from "@/types/installer";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { DirectoryFilters } from "@/components/directory/DirectoryFilters";
import { InstallerGrid } from "@/components/directory/InstallerGrid";

interface InstallersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getSingleParam(val: string | string[] | undefined): string {
  return Array.isArray(val) ? (val[0] ?? "") : (val ?? "");
}

export async function generateMetadata({
  searchParams,
}: InstallersPageProps): Promise<Metadata> {
  const sp = await searchParams;
  const hasFilters = Boolean(
    getSingleParam(sp.q) ||
      getSingleParam(sp.city) ||
      getSingleParam(sp.service) ||
      getSingleParam(sp.brand) ||
      getSingleParam(sp.segment) ||
      getSingleParam(sp.verified) ||
      getSingleParam(sp.sort) ||
      getSingleParam(sp.page)
  );

  return {
    title: { absolute: "Find UK EV Charger Installers | Compare & Free Quotes" },
    description:
      "Browse verified UK EV charger installers by city, postcode, Ohme, Hypervolt or zappi brand. Check NICEIC, NAPIT & OZEV status and request up to 3 free quotes.",
    alternates: {
      canonical: "/installers",
    },
    robots: hasFilters
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default async function InstallersDirectoryPage({
  searchParams,
}: InstallersPageProps) {
  const sp = await searchParams;
  const q = getSingleParam(sp.q);
  const city = getSingleParam(sp.city);
  const service = getSingleParam(sp.service) as ServiceCategorySlug | "";
  const brand = getSingleParam(sp.brand) as ChargerBrandSlug | "";
  const segment = getSingleParam(sp.segment) as BusinessSegment | "";
  const verified = getSingleParam(sp.verified) === "1";
  const sort = (getSingleParam(sp.sort) || "relevance") as
    | "relevance"
    | "verified_first"
    | "recently_updated"
    | "name_asc";
  const page = Math.max(
    1,
    Number.parseInt(getSingleParam(sp.page) || "1", 10) || 1
  );

  const result = await searchInstallers({
    query: q,
    city,
    service,
    brand,
    segment,
    verifiedOnly: verified,
    sort,
    page,
    pageSize: 9,
  });

  const cities = UK_CITIES;

  return (
    <div className="bg-canvas pb-20">
      {/* Crisp White Editorial Top Stage */}
      <div className="border-b border-border bg-white pb-12 pt-8 sm:pb-14 sm:pt-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { name: "Home", href: "/" },
              { name: "Installers", href: "/installers" },
            ]}
          />

          <header className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <h1 className="text-3xl font-bold leading-[1.03] tracking-[-0.04em] text-obsidian sm:text-5xl lg:text-[3.5rem]">
                UK EV Charger Installer Directory
              </h1>
            </div>
            <div className="lg:col-span-4 lg:pb-1">
              <p className="text-sm leading-relaxed text-ink/75 sm:text-base">
                Filter contractors across England, Scotland, and Wales by
                postcode coverage, hardware brands, and verified schemes.
              </p>
              <Link
                href="/request-a-quote"
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-obsidian underline decoration-teal decoration-2 underline-offset-4 hover:text-brand"
              >
                <span>Or match 3 local installers automatically</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </header>
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6 lg:px-8">
        <DirectoryFilters
          initial={{
            q,
            city,
            service,
            brand,
            segment,
            verified,
            sort,
          }}
          cities={cities.map((c) => ({ slug: c.slug, name: c.name }))}
          totalResults={result.total}
        />

        <InstallerGrid
          installers={result.items}
          currentPage={result.page}
          totalPages={result.totalPages}
          baseQuery={{
            q: q || undefined,
            city: city || undefined,
            service: service || undefined,
            brand: brand || undefined,
            segment: segment || undefined,
            verified: verified ? "1" : undefined,
            sort: sort !== "relevance" ? sort : undefined,
          }}
        />
      </div>
    </div>
  );
}
