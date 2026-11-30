import type { PropertyListing, SeoSettings } from '../types/database.js';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  PURPOSE_LABELS,
  formatAreaSqm,
  formatEgpPrice,
} from './formatters.js';

export const CANONICAL_ORIGIN = 'https://www.share-ek.com';
export const DEFAULT_OG_IMAGE_PATH = '/og-shareek.jpg';

export const DEFAULT_SEO_FALLBACK: SeoSettings = {
  siteName: 'ShareEK – شريك العقاري',
  siteTagline: 'منصة العقارات المصرية',
  defaultTitle: 'ShareEK – شريك العقاري | عقارات للبيع والإيجار في مصر',
  defaultDescription:
    'منصة شريك العقاري — سوق العقارات المصري للبحث والإعلان عن الشقق والفيلات والأراضي والوحدات التجارية والإدارية في 27 محافظة والمدن الجديدة.',
  defaultOgImageUrl: `${CANONICAL_ORIGIN}${DEFAULT_OG_IMAGE_PATH}`,
  canonicalOrigin: CANONICAL_ORIGIN,
  primaryCountry: 'EG',
  primaryRegionLabel: 'جمهورية مصر العربية',
  allowPublicIndexing: true,
  officialContactEnabled: true,
  officialWhatsApp: '01100602788',
  officialEmail: '',
};

export function normalizeCanonicalOrigin(origin?: string | null): string {
  const candidate = (origin || '').trim().replace(/\/+$/, '');
  if (!candidate) return CANONICAL_ORIGIN;
  if (/^https:\/\/[^/]+$/i.test(candidate)) {
    return candidate;
  }
  return CANONICAL_ORIGIN;
}

export function normalizeCanonicalPath(pathname: string): string {
  const clean = (pathname || '/').split('?')[0].split('#')[0].replace(/\/{2,}/g, '/');
  if (!clean || clean === '/') return '/';
  const withSlash = clean.startsWith('/') ? clean : `/${clean}`;
  return withSlash.replace(/\/+$/, '') || '/';
}

export function buildCanonicalUrl(pathname: string, origin?: string | null): string {
  const base = normalizeCanonicalOrigin(origin);
  const path = normalizeCanonicalPath(pathname);
  return path === '/' ? `${base}/` : `${base}${path}`;
}

export function resolveOgImageUrl(imageUrl?: string | null, origin?: string | null): string {
  const base = normalizeCanonicalOrigin(origin);
  const candidate = (imageUrl || '').trim();
  if (!candidate) return `${base}${DEFAULT_OG_IMAGE_PATH}`;
  if (/^https?:\/\//i.test(candidate)) return candidate;
  return `${base}${candidate.startsWith('/') ? candidate : `/${candidate}`}`;
}

export function truncateSeoText(text: string, maxLength = 160): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function buildPropertyPath(property: Pick<PropertyListing, 'id' | 'slug'>): string {
  const identifier = (property.slug || '').trim() || property.id;
  return `/properties/${identifier}`;
}

export function buildPropertyLocationText(
  property: Pick<PropertyListing, 'governorateName' | 'cityName' | 'districtName'>
): string {
  const parts: string[] = [];
  if (property.districtName && property.districtName !== '—' && property.districtName !== property.cityName) {
    parts.push(property.districtName);
  }
  if (property.cityName && property.cityName !== '—') {
    parts.push(property.cityName);
  }
  if (property.governorateName && property.governorateName !== '—') {
    parts.push(property.governorateName);
  }
  return parts.join('، ') || 'مصر';
}

export function buildPropertySeoTitle(
  property: Pick<
    PropertyListing,
    'title' | 'category' | 'purpose' | 'governorateName' | 'cityName' | 'districtName'
  >,
  brandSuffix = 'شريك العقاري'
): string {
  const catLabel = CATEGORY_LABELS[property.category] ?? 'عقار';
  const purposeLabel = PURPOSE_LABELS[property.purpose] ?? '';
  const cityOrGov =
    property.cityName && property.cityName !== '—'
      ? `${property.cityName}، ${property.governorateName}`
      : property.governorateName;
  const full = `${catLabel} ${purposeLabel} في ${cityOrGov} — ${property.title} | ${brandSuffix}`;
  if (full.length <= 80) return full;
  const compactPrefix = `${catLabel} ${purposeLabel} في ${cityOrGov}`;
  const remaining = Math.max(20, 74 - compactPrefix.length - brandSuffix.length - 6);
  const shortTitle = truncateSeoText(property.title, remaining);
  return `${compactPrefix} — ${shortTitle} | ${brandSuffix}`;
}

export function buildPropertyMetaDescription(
  property: Pick<
    PropertyListing,
    | 'title'
    | 'description'
    | 'category'
    | 'purpose'
    | 'condition'
    | 'priceEgp'
    | 'areaSqm'
    | 'bedrooms'
    | 'governorateName'
    | 'cityName'
    | 'districtName'
  >
): string {
  const catLabel = CATEGORY_LABELS[property.category] ?? 'عقار';
  const purposeLabel = PURPOSE_LABELS[property.purpose] ?? '';
  const loc = buildPropertyLocationText(property);
  const priceText = property.priceEgp > 0 ? formatEgpPrice(property.priceEgp, property.purpose) : '';
  const areaText = property.areaSqm > 0 ? `بمساحة ${formatAreaSqm(property.areaSqm)}` : '';
  const roomsText =
    typeof property.bedrooms === 'number' && property.bedrooms > 0
      ? `${property.bedrooms} غرف`
      : '';
  const condText = CONDITION_LABELS[property.condition] ?? '';
  const specs = [areaText, roomsText, condText, priceText ? `بسعر ${priceText}` : '']
    .filter(Boolean)
    .join('، ');
  const lead = `${catLabel} ${purposeLabel} في ${loc}${specs ? ` — ${specs}` : ''}.`;
  if (lead.length >= 135) {
    return truncateSeoText(lead, 160);
  }
  const summary = property.description ? ` ${property.description.replace(/\s+/g, ' ').trim()}` : '';
  return truncateSeoText(`${lead}${summary}`, 160);
}

export function buildPropertyImageAlt(
  property: Pick<
    PropertyListing,
    'title' | 'category' | 'purpose' | 'areaSqm' | 'governorateName' | 'cityName' | 'districtName'
  >,
  index = 0
): string {
  const catLabel = CATEGORY_LABELS[property.category] ?? 'عقار';
  const purposeLabel = PURPOSE_LABELS[property.purpose] ?? '';
  const loc = buildPropertyLocationText(property);
  const areaPart = property.areaSqm > 0 ? ` بمساحة ${formatAreaSqm(property.areaSqm)}` : '';
  const idxPart = index > 0 ? ` — صورة ${index + 1}` : '';
  return `${catLabel} ${purposeLabel}${areaPart} في ${loc} — ${property.title}${idxPart}`;
}

export function buildPropertySocialImageUrl(
  property: Pick<PropertyListing, 'id' | 'media'>,
  seo?: Partial<SeoSettings>
): string {
  const origin = normalizeCanonicalOrigin(seo?.canonicalOrigin);
  if (property.media && property.media.length > 0) {
    return `${origin}/api/media?property=${encodeURIComponent(property.id)}`;
  }
  return resolveOgImageUrl(seo?.defaultOgImageUrl, origin);
}

export function buildOrganizationJsonLd(seo: SeoSettings): Record<string, unknown> {
  const origin = normalizeCanonicalOrigin(seo.canonicalOrigin);
  const logoUrl = resolveOgImageUrl(seo.defaultOgImageUrl, origin);
  const org: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: seo.siteName || DEFAULT_SEO_FALLBACK.siteName,
    alternateName: ['ShareEK', 'شريك العقاري'],
    url: `${origin}/`,
    logo: logoUrl,
    areaServed: {
      '@type': 'Country',
      name: seo.primaryRegionLabel || 'جمهورية مصر العربية',
    },
  };

  if (seo.officialContactEnabled) {
    const cleanPhone = (seo.officialWhatsApp || '').replace(/[^\d+]/g, '');
    const cleanEmail = (seo.officialEmail || '').trim();
    if (cleanPhone || cleanEmail) {
      org.contactPoint = [
        {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          availableLanguage: ['Arabic', 'English'],
          ...(cleanPhone
            ? {
                telephone: cleanPhone.startsWith('0')
                  ? `+2${cleanPhone}`
                  : cleanPhone.startsWith('+')
                    ? cleanPhone
                    : `+${cleanPhone}`,
              }
            : {}),
          ...(cleanEmail ? { email: cleanEmail } : {}),
        },
      ];
    }
  }

  return org;
}

export function buildWebsiteJsonLd(seo: SeoSettings): Record<string, unknown> {
  const origin = normalizeCanonicalOrigin(seo.canonicalOrigin);
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: seo.siteName || DEFAULT_SEO_FALLBACK.siteName,
    url: `${origin}/`,
    inLanguage: 'ar-EG',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${origin}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
  origin?: string | null
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path, origin),
    })),
  };
}

export function buildPropertyJsonLd(
  property: PropertyListing,
  seo: SeoSettings
): Record<string, unknown> {
  const origin = normalizeCanonicalOrigin(seo.canonicalOrigin);
  const canonicalUrl = buildCanonicalUrl(buildPropertyPath(property), origin);
  const ogImage = buildPropertySocialImageUrl(property, seo);
  const hasCity = property.cityName && property.cityName !== '—';
  const hasDistrict = property.districtName && property.districtName !== '—';

  const address: Record<string, unknown> = {
    '@type': 'PostalAddress',
    addressCountry: seo.primaryCountry || 'EG',
    addressRegion: property.governorateName || 'مصر',
  };
  if (hasCity) address.addressLocality = property.cityName;
  if (hasDistrict) address.streetAddress = property.districtName;

  const listing: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: property.title,
    description: buildPropertyMetaDescription(property),
    url: canonicalUrl,
    inLanguage: 'ar-EG',
    image: [ogImage],
    datePosted: property.publishedAt || property.createdAt,
    ...(property.expiresAt ? { validThrough: property.expiresAt } : {}),
    address,
    offers: {
      '@type': 'Offer',
      price: property.priceEgp,
      priceCurrency: 'EGP',
      availability: 'https://schema.org/InStock',
      url: canonicalUrl,
    },
  };

  if (property.areaSqm > 0) {
    listing.floorSize = {
      '@type': 'QuantitativeValue',
      value: property.areaSqm,
      unitCode: 'MTK',
      unitText: 'م²',
    };
  }
  if (typeof property.bedrooms === 'number' && property.bedrooms > 0) {
    listing.numberOfRooms = property.bedrooms;
  }
  if (typeof property.bathrooms === 'number' && property.bathrooms > 0) {
    listing.numberOfBathroomsTotal = property.bathrooms;
  }

  return listing;
}

export function escapeHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function serializeJsonLdSafe(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
