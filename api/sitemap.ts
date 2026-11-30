import { buildCanonicalUrl, escapeHtml, normalizeCanonicalOrigin } from '../src/utils/seo.js';
import {
  fetchActiveLocationsServer,
  fetchPublishedPropertiesForSitemapServer,
  fetchSeoSettingsServer,
  type PublicLocationRow,
  type PublicPropertySitemapRow,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from './_supabase.js';

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

function toIsoDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

export function buildSitemapXml(params: {
  origin: string;
  allowPublicIndexing: boolean;
  locations: PublicLocationRow[];
  properties: PublicPropertySitemapRow[];
}): string {
  const origin = normalizeCanonicalOrigin(params.origin);
  if (!params.allowPublicIndexing) {
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '</urlset>',
      '',
    ].join('\n');
  }

  const seen = new Set<string>();
  const entries: SitemapEntry[] = [];
  const pushEntry = (entry: SitemapEntry) => {
    if (seen.has(entry.loc)) return;
    seen.add(entry.loc);
    entries.push(entry);
  };

  // 1. Static public pages
  const staticPages: Array<{
    path: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
  }> = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/search', changefreq: 'daily', priority: '0.9' },
    { path: '/locations', changefreq: 'weekly', priority: '0.85' },
    { path: '/projects', changefreq: 'weekly', priority: '0.8' },
    { path: '/about', changefreq: 'monthly', priority: '0.5' },
    { path: '/contact', changefreq: 'monthly', priority: '0.5' },
    { path: '/privacy', changefreq: 'monthly', priority: '0.4' },
    { path: '/terms', changefreq: 'monthly', priority: '0.4' },
    { path: '/disclaimer', changefreq: 'monthly', priority: '0.4' },
    { path: '/ad-policy', changefreq: 'monthly', priority: '0.4' },
  ];

  for (const page of staticPages) {
    pushEntry({
      loc: buildCanonicalUrl(page.path, origin),
      changefreq: page.changefreq,
      priority: page.priority,
    });
  }

  // 2. Active governorates and cities/new urban communities
  const govById = new Map<string, PublicLocationRow>();
  for (const loc of params.locations) {
    if (loc.level === 'governorate' && loc.slug) {
      govById.set(loc.id, loc);
      pushEntry({
        loc: buildCanonicalUrl(`/gov/${loc.slug}`, origin),
        lastmod: toIsoDate(loc.updated_at),
        changefreq: 'daily',
        priority: '0.8',
      });
    }
  }

  for (const loc of params.locations) {
    if (loc.level === 'city' && loc.slug && loc.parent_id) {
      const parentGov = govById.get(loc.parent_id);
      if (parentGov?.slug) {
        pushEntry({
          loc: buildCanonicalUrl(`/gov/${parentGov.slug}/${loc.slug}`, origin),
          lastmod: toIsoDate(loc.updated_at),
          changefreq: 'daily',
          priority: '0.75',
        });
      }
    }
  }

  // 3. Active published, non-archived, non-expired properties only
  for (const prop of params.properties) {
    const slugOrId = (prop.slug || '').trim() || prop.id;
    if (!slugOrId) continue;
    pushEntry({
      loc: buildCanonicalUrl(`/properties/${slugOrId}`, origin),
      lastmod: toIsoDate(prop.updated_at || prop.published_at),
      changefreq: 'daily',
      priority: '0.9',
    });
  }

  const urlNodes = entries
    .map((e) => {
      const lines = ['  <url>', `    <loc>${escapeHtml(e.loc)}</loc>`];
      if (e.lastmod) {
        lines.push(`    <lastmod>${escapeHtml(e.lastmod)}</lastmod>`);
      }
      lines.push(`    <changefreq>${e.changefreq}</changefreq>`);
      lines.push(`    <priority>${e.priority}</priority>`);
      lines.push('  </url>');
      return lines.join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlNodes,
    '</urlset>',
    '',
  ].join('\n');
}

export default async function handler(
  _req: VercelLikeRequest,
  res: VercelLikeResponse
): Promise<void> {
  const [seo, locations, properties] = await Promise.all([
    fetchSeoSettingsServer(),
    fetchActiveLocationsServer(),
    fetchPublishedPropertiesForSitemapServer(),
  ]);

  const xml = buildSitemapXml({
    origin: seo.canonicalOrigin,
    allowPublicIndexing: seo.allowPublicIndexing,
    locations,
    properties,
  });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=180, s-maxage=300, stale-while-revalidate=600');
  res.end(xml);
}
