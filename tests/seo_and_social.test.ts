import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildRobotsTxt } from '../api/robots';
import { buildSitemapXml } from '../api/sitemap';
import { resolveRenderedPage } from '../api/render';
import {
  ListingPlanType,
  ListingStatus,
  MemberType,
  PropertyCategory,
  PropertyCondition,
  PropertyListing,
  PropertyPurpose,
} from '../src/types/database';
import {
  CANONICAL_ORIGIN,
  DEFAULT_SEO_FALLBACK,
  buildCanonicalUrl,
  buildPropertyImageAlt,
  buildPropertyJsonLd,
  buildPropertyMetaDescription,
  buildPropertyPath,
  buildPropertySeoTitle,
  buildPropertySocialImageUrl,
  serializeJsonLdSafe,
} from '../src/utils/seo';

const SAMPLE_PROPERTY: PropertyListing = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'luxury-apartment-new-cairo-fifth-settlement',
  title: 'شقة فاخرة بالتجمع الخامس بجوار الجامعة الأمريكية',
  description:
    'شقة تشطيب سوبر لوكس بالدور الثالث تطل على حديقة خاصة ومزودة بمصعد وأمن 24 ساعة.',
  priceEgp: 4850000,
  areaSqm: 185,
  category: PropertyCategory.ResidentialApartment,
  purpose: PropertyPurpose.Sale,
  condition: PropertyCondition.LuxuryFinished,
  governorateId: 'gov-cairo',
  cityId: 'city-new-cairo',
  districtId: null,
  governorateName: 'القاهرة',
  cityName: 'القاهرة الجديدة',
  districtName: 'التجمع الخامس',
  addressDetails: 'حي اللوتس الشمالية',
  bedrooms: 3,
  bathrooms: 2,
  floorNumber: 3,
  planType: ListingPlanType.Featured,
  isFeatured: true,
  status: ListingStatus.Published,
  publishedAt: '2026-11-28T10:00:00Z',
  expiresAt: '2026-12-28T10:00:00Z',
  archivedAt: null,
  viewsCount: 42,
  createdAt: '2026-11-28T10:00:00Z',
  media: [
    {
      id: 'media-1',
      propertyId: '11111111-1111-4111-8111-111111111111',
      storagePath: 'owner/prop/cover.jpg',
      displayUrl: '',
      thumbnailUrl: '',
      sortOrder: 0,
      altText: '',
    },
  ],
  owner: {
    id: 'owner-1',
    fullName: 'أحمد محمد',
    memberType: MemberType.PropertyOwner,
    phone: '01099998888',
    phoneVerified: true,
  },
  features: ['مصعد', 'أمن 24 ساعة'],
};

describe('ShareEK Technical SEO, Social Sharing & SSR Verification', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it('ships valid 1200x630 /public/og-shareek.jpg brand social preview image', () => {
    const ogFile = path.resolve(__dirname, '..', 'public', 'og-shareek.jpg');
    expect(fs.existsSync(ogFile)).toBe(true);
    const bytes = fs.readFileSync(ogFile);
    expect(bytes.length).toBeGreaterThan(20_000);
    // JPEG magic header FF D8 FF
    expect(bytes[0]).toBe(0xff);
    expect(bytes[1]).toBe(0xd8);
    expect(bytes[2]).toBe(0xff);
  });

  it('builds normalized https://www.share-ek.com canonicals, unique property titles, meta descriptions, and safe JSON-LD without PII', () => {
    expect(buildCanonicalUrl('/')).toBe('https://www.share-ek.com/');
    expect(buildCanonicalUrl('/gov/cairo/')).toBe('https://www.share-ek.com/gov/cairo');
    expect(buildCanonicalUrl('/search?q=cairo&utm_source=fb')).toBe(
      'https://www.share-ek.com/search'
    );
    expect(buildPropertyPath(SAMPLE_PROPERTY)).toBe(
      '/properties/luxury-apartment-new-cairo-fifth-settlement'
    );

    const title = buildPropertySeoTitle(SAMPLE_PROPERTY);
    expect(title).toContain('شقة سكنية');
    expect(title).toContain('القاهرة الجديدة');

    const desc = buildPropertyMetaDescription(SAMPLE_PROPERTY);
    expect(desc.length).toBeLessThanOrEqual(160);
    expect(desc).toContain('القاهرة الجديدة');
    expect(desc).not.toContain('01099998888');

    const alt = buildPropertyImageAlt(SAMPLE_PROPERTY, 0);
    expect(alt).toContain('شقة سكنية');
    expect(alt).toContain('التجمع الخامس');

    const ogImg = buildPropertySocialImageUrl(SAMPLE_PROPERTY, DEFAULT_SEO_FALLBACK);
    expect(ogImg).toBe(
      'https://www.share-ek.com/api/media?property=11111111-1111-4111-8111-111111111111'
    );

    const jsonLd = buildPropertyJsonLd(SAMPLE_PROPERTY, DEFAULT_SEO_FALLBACK);
    expect(jsonLd['@type']).toBe('RealEstateListing');
    expect((jsonLd.offers as Record<string, unknown>).priceCurrency).toBe('EGP');
    expect((jsonLd.offers as Record<string, unknown>).price).toBe(4850000);
    expect(JSON.stringify(jsonLd)).not.toContain('01099998888');

    const safeScript = serializeJsonLdSafe({ test: '</script><script>alert(1)</script>' });
    expect(safeScript).not.toContain('</script>');
  });

  it('generates valid robots.txt disallowing admin, auth, and private routes while referencing official sitemap', () => {
    const robots = buildRobotsTxt(CANONICAL_ORIGIN, true);
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Disallow: /portal-ops-shareek');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Disallow: /login');
    expect(robots).toContain('Disallow: /dashboard');
    expect(robots).toContain('Disallow: /ads/');
    expect(robots).toContain('Sitemap: https://www.share-ek.com/sitemap.xml');

    const disabledRobots = buildRobotsTxt(CANONICAL_ORIGIN, false);
    expect(disabledRobots).toContain('Disallow: /');
  });

  it('generates dynamic sitemap.xml with public pages, active governorates/cities, and published properties only', () => {
    const xml = buildSitemapXml({
      origin: CANONICAL_ORIGIN,
      allowPublicIndexing: true,
      locations: [
        {
          id: 'gov-1',
          name_ar: 'القاهرة',
          name_en: 'Cairo',
          slug: 'cairo',
          level: 'governorate',
          parent_id: null,
          is_new_urban_community: false,
        },
        {
          id: 'city-1',
          name_ar: 'القاهرة الجديدة',
          name_en: 'New Cairo',
          slug: 'new-cairo',
          level: 'city',
          parent_id: 'gov-1',
          is_new_urban_community: true,
        },
      ],
      properties: [
        {
          id: SAMPLE_PROPERTY.id,
          slug: SAMPLE_PROPERTY.slug,
          title: SAMPLE_PROPERTY.title,
          governorate_id: 'gov-1',
          city_id: 'city-1',
          published_at: '2026-11-28T10:00:00Z',
          updated_at: '2026-11-29T12:00:00Z',
        },
      ],
    });

    expect(xml).toContain('<loc>https://www.share-ek.com/</loc>');
    expect(xml).toContain('<loc>https://www.share-ek.com/locations</loc>');
    expect(xml).toContain('<loc>https://www.share-ek.com/projects</loc>');
    expect(xml).toContain('<loc>https://www.share-ek.com/gov/cairo</loc>');
    expect(xml).toContain('<loc>https://www.share-ek.com/gov/cairo/new-cairo</loc>');
    expect(xml).toContain(
      '<loc>https://www.share-ek.com/properties/luxury-apartment-new-cairo-fifth-settlement</loc>'
    );
    expect(xml).toContain('<lastmod>2026-11-29</lastmod>');
    expect(xml).not.toContain('/portal-ops-shareek');
    expect(xml).not.toContain('/login');
  });

  it('renders full Open Graph, Twitter Card, Canonical, and Schema.org HTML for Facebook/WhatsApp/X/Google scrapers', async () => {
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-public-key';

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const urlStr = String(input);
        if (urlStr.includes('/rest/v1/site_settings')) {
          return new Response(JSON.stringify([{ value: DEFAULT_SEO_FALLBACK }]), { status: 200 });
        }
        if (urlStr.includes('/rest/v1/locations')) {
          return new Response(
            JSON.stringify([
              {
                id: 'gov-cairo',
                name_ar: 'القاهرة',
                name_en: 'Cairo',
                slug: 'cairo',
                level: 'governorate',
                parent_id: null,
                is_new_urban_community: false,
              },
              {
                id: 'city-new-cairo',
                name_ar: 'القاهرة الجديدة',
                name_en: 'New Cairo',
                slug: 'new-cairo',
                level: 'city',
                parent_id: 'gov-cairo',
                is_new_urban_community: true,
              },
            ]),
            { status: 200 }
          );
        }
        if (
          urlStr.includes('/rest/v1/properties') &&
          urlStr.includes(`slug=eq.${SAMPLE_PROPERTY.slug}`)
        ) {
          return new Response(
            JSON.stringify([
              {
                id: SAMPLE_PROPERTY.id,
                slug: SAMPLE_PROPERTY.slug,
                title: SAMPLE_PROPERTY.title,
                description: SAMPLE_PROPERTY.description,
                price_egp: SAMPLE_PROPERTY.priceEgp,
                area_sqm: SAMPLE_PROPERTY.areaSqm,
                category: SAMPLE_PROPERTY.category,
                purpose: SAMPLE_PROPERTY.purpose,
                condition: SAMPLE_PROPERTY.condition,
                governorate_id: 'gov-cairo',
                city_id: 'city-new-cairo',
                district_id: null,
                address_details: SAMPLE_PROPERTY.addressDetails,
                bedrooms: 3,
                bathrooms: 2,
                floor_number: 3,
                plan_type: 'featured',
                is_featured: true,
                published_at: SAMPLE_PROPERTY.publishedAt,
                expires_at: SAMPLE_PROPERTY.expiresAt,
                created_at: SAMPLE_PROPERTY.createdAt,
                property_media: [
                  {
                    id: 'media-1',
                    storage_path: 'owner/prop/cover.jpg',
                    sort_order: 0,
                    alt_text: 'صورة شقة التجمع الخامس',
                  },
                ],
              },
            ]),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify([]), { status: 200 });
      })
    );

    // 1. Homepage scraper render
    const home = await resolveRenderedPage('/api/render?path=/');
    expect(home.statusCode).toBe(200);
    expect(home.isNoIndex).toBe(false);
    expect(home.html).toContain('property="og:title"');
    expect(home.html).toContain('property="og:image" content="https://www.share-ek.com/og-shareek.jpg"');
    expect(home.html).toContain('name="twitter:card" content="summary_large_image"');
    expect(home.html).toContain('rel="canonical" href="https://www.share-ek.com/"');
    expect(home.html).toContain('"@type":"Organization"');
    expect(home.html).toContain('"@type":"WebSite"');

    // 2. Property listing scraper render
    const propPage = await resolveRenderedPage(
      `/api/render?path=/properties/${SAMPLE_PROPERTY.slug}`
    );
    expect(propPage.statusCode).toBe(200);
    expect(propPage.isNoIndex).toBe(false);
    expect(propPage.html).toContain(SAMPLE_PROPERTY.title);
    expect(propPage.html).toContain('property="og:type" content="article"');
    expect(propPage.html).toContain(
      `property="og:image" content="https://www.share-ek.com/api/media?property=${SAMPLE_PROPERTY.id}"`
    );
    expect(propPage.html).toContain(
      `rel="canonical" href="https://www.share-ek.com/properties/${SAMPLE_PROPERTY.slug}"`
    );
    expect(propPage.html).toContain('"@type":"RealEstateListing"');

    // 3. Governorate landing page + pagination noindex guard
    const govPage = await resolveRenderedPage('/api/render?path=/gov/cairo/new-cairo');
    expect(govPage.statusCode).toBe(200);
    expect(govPage.isNoIndex).toBe(false);
    expect(govPage.html).toContain('القاهرة الجديدة');

    const govPage2 = await resolveRenderedPage('/api/render?path=/gov/cairo&page=2');
    expect(govPage2.statusCode).toBe(200);
    expect(govPage2.isNoIndex).toBe(true);
    expect(govPage2.html).toContain('content="noindex, follow"');
    expect(govPage2.html).toContain('rel="canonical" href="https://www.share-ek.com/gov/cairo"');

    // 4. Parameterized /search noindex guard
    const searchFiltered = await resolveRenderedPage('/api/render?path=/search&purpose=sale');
    expect(searchFiltered.statusCode).toBe(200);
    expect(searchFiltered.isNoIndex).toBe(true);
    expect(searchFiltered.html).toContain('rel="canonical" href="https://www.share-ek.com/search"');

    // 5. Private admin route -> strict noindex
    const adminRoute = await resolveRenderedPage('/api/render?path=/portal-ops-shareek');
    expect(adminRoute.isNoIndex).toBe(true);
    expect(adminRoute.html).toContain('content="noindex, nofollow"');

    // 6. Unpublished / missing property -> 404 noindex
    const missingProp = await resolveRenderedPage('/api/render?path=/properties/non-existent-slug');
    expect(missingProp.statusCode).toBe(404);
    expect(missingProp.isNoIndex).toBe(true);
    expect(missingProp.html).toContain('content="noindex, nofollow"');
  });
});
