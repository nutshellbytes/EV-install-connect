"use client";

import * as React from "react";
import { cn } from "@/lib/utils/cn";

const FREE_EMAIL_HOSTS = new Set([
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.co.uk",
  "outlook.com",
  "outlook.co.uk",
  "live.com",
  "live.co.uk",
  "yahoo.com",
  "yahoo.co.uk",
  "icloud.com",
  "me.com",
  "aol.com",
  "btinternet.com",
  "sky.com",
  "virginmedia.com",
  "talktalk.net",
  "ntlworld.com",
  "protonmail.com",
  "proton.me",
]);

function extractDomain(
  websiteUrl?: string | null,
  email?: string | null
): string | null {
  const blocked = [
    "facebook.com",
    "instagram.com",
    "linkedin.com",
    "twitter.com",
    "x.com",
    "yell.com",
    "checkatrade.com",
    "trustpilot.com",
  ];

  if (websiteUrl) {
    try {
      const normalized = /^https?:\/\//i.test(websiteUrl.trim())
        ? websiteUrl.trim()
        : `https://${websiteUrl.trim()}`;
      const host = new URL(normalized)
        .hostname.replace(/^www\./i, "")
        .toLowerCase();
      if (
        host &&
        host.includes(".") &&
        !blocked.some((b) => host === b || host.endsWith(`.${b}`))
      ) {
        return host;
      }
    } catch {
      // fall through to email domain
    }
  }

  if (email && email.includes("@")) {
    const host = email.split("@")[1]?.trim().toLowerCase() ?? "";
    if (
      host &&
      host.includes(".") &&
      !FREE_EMAIL_HOSTS.has(host) &&
      !blocked.some((b) => host === b || host.endsWith(`.${b}`))
    ) {
      return host;
    }
  }

  return null;
}

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/** Harmonious, high-contrast fallback avatar themes derived from the brand palette */
const FALLBACK_THEMES = [
  "bg-gradient-to-br from-obsidian to-forest text-aqua ring-1 ring-obsidian/10",
  "bg-gradient-to-br from-teal to-brand text-white ring-1 ring-teal/20",
  "bg-gradient-to-br from-mint to-aqua/80 text-obsidian ring-1 ring-teal/20",
  "bg-gradient-to-br from-forest to-brand text-mint ring-1 ring-forest/15",
  "bg-gradient-to-br from-blush to-mint/70 text-obsidian ring-1 ring-border",
] as const;

interface CompanyAvatarProps {
  name: string;
  monogram: string;
  websiteUrl?: string | null;
  email?: string | null;
  size?: "sm" | "md" | "lg";
  tone?: "dark" | "light";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-10 w-10 rounded-xl text-xs",
  md: "h-12 w-12 rounded-2xl text-sm",
  lg: "h-16 w-16 rounded-2xl text-xl",
};

const IMG_PADDING = {
  sm: "p-1.5",
  md: "p-2",
  lg: "p-2.5",
};

/**
 * Displays the company's real website logo/favicon via a multi-source waterfall
 * (Google S2 -> DuckDuckGo Icons) when `websiteUrl` or a custom company email
 * domain is present, falling back to a distinct deterministic brand badge when
 * no logo exists.
 */
export function CompanyAvatar({
  name,
  monogram,
  websiteUrl,
  email,
  size = "md",
  tone = "dark",
  className,
}: CompanyAvatarProps) {
  const domain = React.useMemo(
    () => extractDomain(websiteUrl, email),
    [websiteUrl, email]
  );
  const sources = React.useMemo(() => {
    if (!domain) return [];
    return [
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
      `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`,
    ];
  }, [domain]);

  const [sourceIndex, setSourceIndex] = React.useState(0);

  React.useEffect(() => {
    setSourceIndex(0);
  }, [domain]);

  const activeSrc = sources[sourceIndex] ?? null;

  if (activeSrc) {
    return (
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden border bg-white shadow-2xs",
          tone === "light" ? "border-white/20" : "border-border",
          SIZE_CLASSES[size],
          IMG_PADDING[size],
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeSrc}
          alt={`${name} logo`}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          referrerPolicy="no-referrer"
          onError={() => setSourceIndex((prev) => prev + 1)}
          onLoad={(e) => {
            // Google S2 returns a 16x16 generic globe when a domain has no favicon;
            // advance to DuckDuckGo icon or fall back to styled monogram.
            if (sourceIndex === 0 && e.currentTarget.naturalWidth <= 16) {
              setSourceIndex((prev) => prev + 1);
            }
          }}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  const themeClass =
    tone === "light"
      ? "bg-gradient-to-br from-aqua to-mint text-obsidian ring-1 ring-white/25"
      : FALLBACK_THEMES[hashString(name) % FALLBACK_THEMES.length];

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden font-bold tracking-tight shadow-2xs",
        themeClass,
        SIZE_CLASSES[size],
        className
      )}
      aria-hidden="true"
    >
      <span
        className="pointer-events-none absolute -right-2 -top-2 h-6 w-6 rounded-full bg-white/20 blur-[1px]"
        aria-hidden="true"
      />
      <span className="relative z-10">{monogram}</span>
    </span>
  );
}
