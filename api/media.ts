import fs from 'node:fs';
import path from 'node:path';
import { CANONICAL_ORIGIN } from '../src/utils/seo.js';
import {
  UUID_REGEX,
  fetchSignedPropertyCoverBytes,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from './_supabase.js';

function sendFallbackOgImage(res: VercelLikeResponse): void {
  const ogPath = path.resolve(process.cwd(), 'public', 'og-shareek.jpg');
  if (fs.existsSync(ogPath)) {
    const bytes = fs.readFileSync(ogPath);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.end(bytes);
    return;
  }

  res.statusCode = 302;
  res.setHeader('Location', `${CANONICAL_ORIGIN}/og-shareek.jpg`);
  res.end();
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
): Promise<void> {
  const url = new URL(req.url || '/', CANONICAL_ORIGIN);
  const rawQueryProp = req.query?.property;
  const propertyId = (
    (Array.isArray(rawQueryProp) ? rawQueryProp[0] : rawQueryProp) ||
    url.searchParams.get('property') ||
    ''
  ).trim();

  if (!UUID_REGEX.test(propertyId)) {
    sendFallbackOgImage(res);
    return;
  }

  const img = await fetchSignedPropertyCoverBytes(propertyId);
  if (!img) {
    sendFallbackOgImage(res);
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', img.contentType);
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
  res.end(img.bytes);
}
