"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";

export function MobileNavigation() {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="mobile-primary-nav"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-forest hover:bg-tint transition-colors cursor-pointer"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Menu className="h-5 w-5" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div
          id="mobile-primary-nav"
          className="absolute inset-x-0 top-full z-40 border-b border-border bg-white px-4 pb-6 pt-4 shadow-lg"
        >
            <nav aria-label="Mobile primary navigation" className="flex flex-col space-y-1">
              {siteConfig.navigation.primary.map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "rounded-md px-3 py-2.5 text-base font-medium transition-colors",
                      isActive
                        ? "bg-tint text-forest"
                        : "text-ink hover:bg-tint hover:text-forest"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-4 flex flex-col gap-2.5 border-t border-border pt-4">
              <ButtonLink href="/request-a-quote" variant="primary" size="md" className="w-full">
                Request a quote
              </ButtonLink>
              <ButtonLink href="/for-installers#register" variant="outline" size="md" className="w-full">
                List your business
              </ButtonLink>
            </div>
        </div>
      ) : null}
    </div>
  );
}
