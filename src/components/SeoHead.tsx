import React, { useEffect, useState } from 'react';
import {
  DEFAULT_SEO_SETTINGS,
  getCachedPublicSettings,
  getPublicSettings,
} from '../services/settingsService';
import type { SeoSettings } from '../types/database';
import {
  buildCanonicalUrl,
  resolveOgImageUrl,
  serializeJsonLdSafe,
  truncateSeoText,
} from '../utils/seo';

export interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  noindex?: boolean;
  robots?: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  ogImageAlt?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
  seoSettings?: SeoSettings;
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export const SeoHead: React.FC<SeoHeadProps> = ({
  title,
  description,
  canonicalPath = '/',
  noindex = false,
  robots,
  ogType = 'website',
  ogImage,
  ogImageAlt,
  jsonLd,
  seoSettings,
}) => {
  const [loadedSeo, setLoadedSeo] = useState<SeoSettings>(
    () => seoSettings ?? getCachedPublicSettings()?.seo ?? DEFAULT_SEO_SETTINGS
  );

  useEffect(() => {
    if (seoSettings) {
      setLoadedSeo(seoSettings);
      return;
    }
    let active = true;
    getPublicSettings().then((settings) => {
      if (active && settings.seo) {
        setLoadedSeo(settings.seo);
      }
    });
    return () => {
      active = false;
    };
  }, [seoSettings]);

  const effectiveSeo = seoSettings ?? loadedSeo;
  const serializedJsonLd = jsonLd ? serializeJsonLdSafe(jsonLd) : '';

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const cleanTitle = title.trim() || effectiveSeo.defaultTitle;
    const cleanDescription = truncateSeoText(description || effectiveSeo.defaultDescription, 160);
    const canonicalUrl = buildCanonicalUrl(canonicalPath, effectiveSeo.canonicalOrigin);
    const resolvedImage = resolveOgImageUrl(
      ogImage || effectiveSeo.defaultOgImageUrl,
      effectiveSeo.canonicalOrigin
    );
    const resolvedAlt = ogImageAlt || cleanTitle;
    const effectiveRobots =
      noindex || effectiveSeo.allowPublicIndexing === false
        ? 'noindex, nofollow'
        : robots || 'index, follow, max-image-preview:large, max-snippet:-1';

    document.title = cleanTitle;
    upsertCanonicalLink(canonicalUrl);
    upsertMetaTag('name', 'description', cleanDescription);
    upsertMetaTag('name', 'robots', effectiveRobots);

    // Open Graph
    upsertMetaTag('property', 'og:site_name', effectiveSeo.siteName);
    upsertMetaTag('property', 'og:locale', 'ar_EG');
    upsertMetaTag('property', 'og:title', cleanTitle);
    upsertMetaTag('property', 'og:description', cleanDescription);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:image', resolvedImage);
    upsertMetaTag('property', 'og:image:width', '1200');
    upsertMetaTag('property', 'og:image:height', '630');
    upsertMetaTag('property', 'og:image:alt', resolvedAlt);

    // Twitter Cards
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', cleanTitle);
    upsertMetaTag('name', 'twitter:description', cleanDescription);
    upsertMetaTag('name', 'twitter:image', resolvedImage);
    upsertMetaTag('name', 'twitter:image:alt', resolvedAlt);

    // Structured Data (Schema.org JSON-LD)
    const scriptId = 'shareek-jsonld';
    const existingScript = document.getElementById(scriptId);
    if (serializedJsonLd) {
      let scriptEl = existingScript as HTMLScriptElement | null;
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = scriptId;
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = serializedJsonLd;
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [
    title,
    description,
    canonicalPath,
    noindex,
    robots,
    ogType,
    ogImage,
    ogImageAlt,
    serializedJsonLd,
    effectiveSeo,
  ]);

  return null;
};
