import { normalizeCanonicalOrigin } from '../src/utils/seo.js';
import {
  fetchSeoSettingsServer,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from './_supabase.js';

export function buildRobotsTxt(origin: string, allowPublicIndexing: boolean): string {
  const base = normalizeCanonicalOrigin(origin);
  if (!allowPublicIndexing) {
    return [
      'User-agent: *',
      'Disallow: /',
      '',
      `Sitemap: ${base}/sitemap.xml`,
      '',
    ].join('\n');
  }

  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /portal-ops-shareek',
    'Disallow: /admin',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /verify-email',
    'Disallow: /reset-password',
    'Disallow: /dashboard',
    'Disallow: /my-ads',
    'Disallow: /profile',
    'Disallow: /favorites',
    'Disallow: /ads/',
    'Disallow: /api/render',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

export default async function handler(
  _req: VercelLikeRequest,
  res: VercelLikeResponse
): Promise<void> {
  const seo = await fetchSeoSettingsServer();
  const body = buildRobotsTxt(seo.canonicalOrigin, seo.allowPublicIndexing);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
  res.end(body);
}
