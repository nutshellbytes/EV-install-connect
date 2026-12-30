import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getInstallerBySlug,
  getRelatedInstallers,
} from "@/lib/data/repository";
import { buildLocalBusinessJsonLd } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { BusinessHeader } from "@/components/installer/BusinessHeader";
import {
  CertificationsSection,
  ContactPanel,
  ServiceAreasSection,
  ServicesList,
} from "@/components/installer/InstallerSections";
import { InstallerCard } from "@/components/directory/InstallerCard";

export const revalidate = 300;

interface InstallerProfilePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  // Render installer profiles on-demand and cache via 300s ISR instead of loading 5,500+ rows at build time
  return [];
}

export async function generateMetadata({
  params,
}: InstallerProfilePageProps): Promise<Metadata> {
  const { slug } = await params;
  const installer = await getInstallerBySlug(slug);
  if (!installer) {
    return {
      title: "Installer not found",
      robots: { index: false, follow: false },
    };
  }

  const citySuffix = `EV Installer in ${installer.cityName}`;
  const fullTitle = `${installer.name} – ${citySuffix}`;
  const pageTitle =
    fullTitle.length <= 60
      ? fullTitle
      : `${installer.name} – ${installer.cityName} EV Installer`;

  const topCert = installer.certifications.find(
    (c) => c.verificationState === "independently_verified"
  );
  const schemeHint = topCert
    ? `${topCert.code} verified`
    : installer.certifications[0]
      ? `${installer.certifications[0].code} listed`
      : "UK EV specialist";
  const topBrands = installer.chargerBrands
    .slice(0, 3)
    .map((slug) =>
      slug === "myenergi-zappi"
        ? "zappi"
        : slug
            .split("-")
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ")
    );
  const brandHint =
    topBrands.length > 0 ? ` Installs ${topBrands.join(", ")}.` : "";
  const rawDescription = `${installer.name} (${installer.cityName}) — ${schemeHint}.${brandHint} Check credentials, services & request free EV charger quotes.`;
  const pageDescription =
    rawDescription.length <= 160
      ? rawDescription
      : installer.shortDescription;

  return {
    title: { absolute: pageTitle },
    description: pageDescription,
    alternates: {
      canonical: `/installers/${installer.slug}`,
    },
    openGraph: {
      title: pageTitle,
      description: pageDescription,
      url: `/installers/${installer.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: pageDescription,
    },
    robots: installer.isDemoRecord
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default async function InstallerProfilePage({
  params,
}: InstallerProfilePageProps) {
  const { slug } = await params;
  const installer = await getInstallerBySlug(slug);
  if (!installer) {
    notFound();
  }

  const related = await getRelatedInstallers(installer, 3);

  return (
    <>
      <JsonLd data={buildLocalBusinessJsonLd(installer)} />

      <div className="bg-canvas pb-20 pt-8 sm:pt-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { name: "Home", href: "/" },
              { name: "Installers", href: "/installers" },
              {
                name: installer.cityName,
                href: `/ev-charger-installers/${installer.citySlug}`,
              },
              { name: installer.name, href: `/installers/${installer.slug}` },
            ]}
          />

          <BusinessHeader installer={installer} />

          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <section className="rounded-[24px] border border-border bg-white p-6 sm:p-8">
                <h2 className="text-xl font-bold tracking-tight text-obsidian">
                  About this installer
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ink/85 sm:text-base">
                  {installer.description}
                </p>
              </section>

              <ServicesList installer={installer} />
              <CertificationsSection installer={installer} />
              <ServiceAreasSection installer={installer} />

              <section className="rounded-[24px] border border-border bg-white p-6 sm:p-8">
                <h2 className="text-xl font-bold tracking-tight text-obsidian">
                  Customer reviews
                </h2>
                {installer.reviews.length === 0 ? (
                  <p className="mt-2.5 text-sm leading-relaxed text-muted">
                    No independently sourced customer reviews are published for
                    this listing yet. EVInstallConnect never displays fabricated
                    ratings or unverified testimonials.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-4">
                    {installer.reviews.map((review) => (
                      <li
                        key={review.id}
                        className="rounded-2xl border border-border bg-canvas p-4"
                      >
                        <div className="flex items-center justify-between text-xs text-muted">
                          <span className="font-bold text-obsidian">
                            {review.authorName}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {review.rating} / 5 &middot; {review.source}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-ink/85">
                          {review.comment}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-24">
                <ContactPanel installer={installer} />
              </div>
            </div>
          </div>

          {related.length > 0 ? (
            <section className="mt-16 border-t border-border pt-12">
              <h2 className="text-2xl font-bold tracking-[-0.03em] text-obsidian sm:text-3xl">
                Other installers near {installer.cityName}
              </h2>
              <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {related.map((item) => (
                  <InstallerCard key={item.id} installer={item} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
