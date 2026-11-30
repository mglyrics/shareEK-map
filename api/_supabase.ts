import type { PropertyListing, SeoSettings } from '../src/types/database.js';
import {
  ListingPlanType,
  ListingStatus,
  MemberType,
  PropertyCategory,
  PropertyCondition,
  PropertyPurpose,
} from '../src/types/database.js';
import { DEFAULT_SEO_FALLBACK, normalizeCanonicalOrigin } from '../src/utils/seo.js';

export interface VercelLikeRequest {
  url?: string;
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

export interface VercelLikeResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(chunk?: string | Uint8Array): void;
}

export interface PublicLocationRow {
  id: string;
  name_ar: string;
  name_en: string;
  slug: string;
  level: 'governorate' | 'city' | 'district' | 'area';
  parent_id: string | null;
  is_new_urban_community: boolean;
  updated_at?: string;
}

export interface PublicPropertySitemapRow {
  id: string;
  slug: string;
  title: string;
  governorate_id: string;
  city_id: string | null;
  published_at: string | null;
  updated_at: string | null;
}

interface RawPropertyDetailRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  price_egp: number | string;
  area_sqm: number | string;
  category: string;
  purpose: string;
  condition: string;
  governorate_id: string;
  city_id: string | null;
  district_id: string | null;
  address_details: string;
  bedrooms: number | null;
  bathrooms: number | null;
  floor_number: number | null;
  plan_type: string;
  is_featured: boolean;
  published_at: string | null;
  expires_at: string | null;
  created_at: string;
  property_media?: Array<{
    id: string;
    storage_path: string;
    sort_order: number;
    alt_text: string;
  }>;
}

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getPublicSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

async function supabaseRestGet<T>(pathAndQuery: string): Promise<T | null> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg) return null;

  try {
    const res = await fetch(`${cfg.url}/rest/v1/${pathAndQuery}`, {
      method: 'GET',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchSeoSettingsServer(): Promise<SeoSettings> {
  const rows = await supabaseRestGet<Array<{ value?: Partial<SeoSettings> }>>(
    'site_settings?key=eq.seo_settings&select=value&limit=1'
  );
  const incoming = rows?.[0]?.value;
  if (!incoming) return { ...DEFAULT_SEO_FALLBACK };

  return {
    siteName:
      typeof incoming.siteName === 'string' && incoming.siteName.trim()
        ? incoming.siteName.trim()
        : DEFAULT_SEO_FALLBACK.siteName,
    siteTagline:
      typeof incoming.siteTagline === 'string' && incoming.siteTagline.trim()
        ? incoming.siteTagline.trim()
        : DEFAULT_SEO_FALLBACK.siteTagline,
    defaultTitle:
      typeof incoming.defaultTitle === 'string' && incoming.defaultTitle.trim()
        ? incoming.defaultTitle.trim()
        : DEFAULT_SEO_FALLBACK.defaultTitle,
    defaultDescription:
      typeof incoming.defaultDescription === 'string' && incoming.defaultDescription.trim()
        ? incoming.defaultDescription.trim()
        : DEFAULT_SEO_FALLBACK.defaultDescription,
    defaultOgImageUrl:
      typeof incoming.defaultOgImageUrl === 'string' && incoming.defaultOgImageUrl.trim()
        ? incoming.defaultOgImageUrl.trim()
        : DEFAULT_SEO_FALLBACK.defaultOgImageUrl,
    canonicalOrigin: normalizeCanonicalOrigin(incoming.canonicalOrigin),
    primaryCountry:
      typeof incoming.primaryCountry === 'string' && incoming.primaryCountry.trim()
        ? incoming.primaryCountry.trim()
        : DEFAULT_SEO_FALLBACK.primaryCountry,
    primaryRegionLabel:
      typeof incoming.primaryRegionLabel === 'string' && incoming.primaryRegionLabel.trim()
        ? incoming.primaryRegionLabel.trim()
        : DEFAULT_SEO_FALLBACK.primaryRegionLabel,
    allowPublicIndexing:
      typeof incoming.allowPublicIndexing === 'boolean'
        ? incoming.allowPublicIndexing
        : DEFAULT_SEO_FALLBACK.allowPublicIndexing,
    officialContactEnabled:
      typeof incoming.officialContactEnabled === 'boolean'
        ? incoming.officialContactEnabled
        : DEFAULT_SEO_FALLBACK.officialContactEnabled,
    officialWhatsApp:
      typeof incoming.officialWhatsApp === 'string'
        ? incoming.officialWhatsApp.trim()
        : DEFAULT_SEO_FALLBACK.officialWhatsApp,
    officialEmail:
      typeof incoming.officialEmail === 'string'
        ? incoming.officialEmail.trim()
        : DEFAULT_SEO_FALLBACK.officialEmail,
  };
}

export async function fetchActiveLocationsServer(): Promise<PublicLocationRow[]> {
  const rows = await supabaseRestGet<PublicLocationRow[]>(
    'locations?is_active=eq.true&select=id,name_ar,name_en,slug,level,parent_id,is_new_urban_community,updated_at&order=sort_order.asc,name_ar.asc'
  );
  return Array.isArray(rows) ? rows : [];
}

export async function fetchPublishedPropertiesForSitemapServer(): Promise<
  PublicPropertySitemapRow[]
> {
  const nowIso = encodeURIComponent(new Date().toISOString());
  const rows = await supabaseRestGet<PublicPropertySitemapRow[]>(
    `properties?status=eq.published&archived_at=is.null&or=(expires_at.is.null,expires_at.gt.${nowIso})&select=id,slug,title,governorate_id,city_id,published_at,updated_at&order=published_at.desc&limit=5000`
  );
  return Array.isArray(rows) ? rows : [];
}

export async function fetchPublishedPropertiesByLocationServer(
  governorateId: string,
  cityId?: string,
  limit = 12
): Promise<PropertyListing[]> {
  const nowIso = encodeURIComponent(new Date().toISOString());
  const cityFilter = cityId ? `&city_id=eq.${encodeURIComponent(cityId)}` : '';
  const rows = await supabaseRestGet<RawPropertyDetailRow[]>(
    `properties?status=eq.published&archived_at=is.null&governorate_id=eq.${encodeURIComponent(
      governorateId
    )}${cityFilter}&or=(expires_at.is.null,expires_at.gt.${nowIso})&select=id,slug,title,description,price_egp,area_sqm,category,purpose,condition,governorate_id,city_id,district_id,address_details,bedrooms,bathrooms,floor_number,plan_type,is_featured,published_at,expires_at,created_at,property_media(id,storage_path,sort_order,alt_text)&order=is_featured.desc,published_at.desc&limit=${limit}`
  );
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const locations = await fetchActiveLocationsServer();
  return rows.map((row) => mapRawPropertyToDomain(row, locations));
}

export async function fetchPublishedPropertyServer(
  idOrSlug: string
): Promise<PropertyListing | null> {
  const clean = (idOrSlug || '').trim();
  if (!clean) return null;

  const nowIso = encodeURIComponent(new Date().toISOString());
  const fieldFilter = UUID_REGEX.test(clean)
    ? `id=eq.${encodeURIComponent(clean)}`
    : `slug=eq.${encodeURIComponent(clean)}`;

  const [rows, locations] = await Promise.all([
    supabaseRestGet<RawPropertyDetailRow[]>(
      `properties?${fieldFilter}&status=eq.published&archived_at=is.null&or=(expires_at.is.null,expires_at.gt.${nowIso})&select=id,slug,title,description,price_egp,area_sqm,category,purpose,condition,governorate_id,city_id,district_id,address_details,bedrooms,bathrooms,floor_number,plan_type,is_featured,published_at,expires_at,created_at,property_media(id,storage_path,sort_order,alt_text)&limit=1`
    ),
    fetchActiveLocationsServer(),
  ]);

  const row = rows?.[0];
  if (!row) return null;
  return mapRawPropertyToDomain(row, locations);
}

function mapRawPropertyToDomain(
  row: RawPropertyDetailRow,
  locations: PublicLocationRow[]
): PropertyListing {
  const locMap = new Map(locations.map((l) => [l.id, l]));
  const gov = locMap.get(row.governorate_id);
  const city = row.city_id ? locMap.get(row.city_id) : undefined;
  const dist = row.district_id ? locMap.get(row.district_id) : undefined;

  const sortedMedia = [...(row.property_media ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    priceEgp: Number(row.price_egp),
    areaSqm: Number(row.area_sqm),
    category: row.category as PropertyCategory,
    purpose: row.purpose as PropertyPurpose,
    condition: row.condition as PropertyCondition,
    governorateId: row.governorate_id,
    cityId: row.city_id,
    districtId: row.district_id,
    governorateName: gov?.name_ar ?? 'مصر',
    cityName: city?.name_ar ?? '—',
    districtName: dist?.name_ar ?? city?.name_ar ?? '—',
    addressDetails: row.address_details,
    bedrooms: row.bedrooms ?? undefined,
    bathrooms: row.bathrooms ?? undefined,
    floorNumber: row.floor_number ?? undefined,
    planType: row.plan_type as ListingPlanType,
    isFeatured: row.is_featured,
    status: ListingStatus.Published,
    publishedAt: row.published_at ?? row.created_at,
    expiresAt: row.expires_at ?? row.created_at,
    createdAt: row.created_at,
    media: sortedMedia.map((m) => ({
      id: m.id,
      propertyId: row.id,
      storagePath: m.storage_path,
      displayUrl: '',
      thumbnailUrl: '',
      sortOrder: m.sort_order,
      altText: m.alt_text,
    })),
    // Strictly omit any private PII on public crawler/social responses
    owner: {
      id: '',
      fullName: 'معلن عبر شريك العقاري',
      memberType: MemberType.PropertyOwner,
      phone: '',
      phoneVerified: false,
    },
    features: [],
  };
}

export async function fetchSignedPropertyCoverBytes(
  propertyId: string
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg || !UUID_REGEX.test(propertyId)) return null;

  const property = await fetchPublishedPropertyServer(propertyId);
  const storagePath = property?.media[0]?.storagePath;
  if (!storagePath || storagePath.includes('..')) return null;

  const encodedPath = storagePath
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');

  try {
    const signRes = await fetch(
      `${cfg.url}/storage/v1/object/sign/property-images/${encodedPath}`,
      {
        method: 'POST',
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ expiresIn: 300 }),
      }
    );
    if (!signRes.ok) return null;
    const signJson = (await signRes.json()) as { signedURL?: string; signedUrl?: string };
    const signedPath = signJson.signedURL || signJson.signedUrl;
    if (!signedPath) return null;

    const fullSignedUrl = /^https?:\/\//i.test(signedPath)
      ? signedPath
      : `${cfg.url}/storage/v1${signedPath.startsWith('/') ? '' : '/'}${signedPath}`;

    const imgRes = await fetch(fullSignedUrl, { method: 'GET' });
    if (!imgRes.ok) return null;

    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) return null;

    const arrayBuffer = await imgRes.arrayBuffer();
    return {
      bytes: new Uint8Array(arrayBuffer),
      contentType,
    };
  } catch {
    return null;
  }
}
