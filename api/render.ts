import fs from 'node:fs';
import path from 'node:path';
import type { SeoSettings } from '../src/types/database.js';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  PURPOSE_LABELS,
  formatAreaSqm,
  formatEgpPrice,
} from '../src/utils/formatters.js';
import {
  CANONICAL_ORIGIN,
  buildBreadcrumbJsonLd,
  buildCanonicalUrl,
  buildOrganizationJsonLd,
  buildPropertyImageAlt,
  buildPropertyJsonLd,
  buildPropertyMetaDescription,
  buildPropertyPath,
  buildPropertySeoTitle,
  buildPropertySocialImageUrl,
  buildWebsiteJsonLd,
  escapeHtml,
  normalizeCanonicalPath,
  resolveOgImageUrl,
  serializeJsonLdSafe,
  truncateSeoText,
} from '../src/utils/seo.js';
import {
  fetchActiveLocationsServer,
  fetchPublishedPropertiesByLocationServer,
  fetchPublishedPropertyServer,
  fetchSeoSettingsServer,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from './_supabase.js';

interface RenderedPageMeta {
  statusCode: number;
  title: string;
  description: string;
  canonicalPath: string;
  robots: string;
  ogType: 'website' | 'article';
  ogImage: string;
  ogImageAlt: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
  bodyHtml: string;
}

const PRIVATE_NOINDEX_PREFIXES = [
  '/portal-ops-shareek',
  '/admin',
  '/login',
  '/register',
  '/verify-email',
  '/reset-password',
  '/dashboard',
  '/my-ads',
  '/profile',
  '/favorites',
  '/ads',
];

const STATIC_PUBLIC_PAGE_META: Record<
  string,
  { title: string; description: string; heading: string; summary: string }
> = {
  '/projects': {
    title: 'المدن الجديدة ومشاريع الإسكان الحكومية | ShareEK – شريك العقاري',
    description:
      'متابعة طروحات ومشاريع الدولة والمدن الجديدة في مصر (هيئة المجتمعات العمرانية، سكن لكل المصريين، بيت الوطن، العاصمة الإدارية) مع توثيق المصادر الرسمية.',
    heading: 'المدن الجديدة ومشاريع الإسكان الحكومية الرسمية',
    summary:
      'قسم مستقل عن إعلانات الأفراد لعرض طروحات الدولة والمدن الجديدة الموثقة برقم الإعلان والمصدر الرسمي.',
  },
  '/about': {
    title: 'من نحن — شريك العقاري | منصة العقارات المصرية',
    description:
      'تعرف على منصة ShareEK – شريك العقاري ودورها كسوق عقاري مصري يغطي 27 محافظة والمدن الجديدة مع فصل واضح لطروحات الدولة.',
    heading: 'من نحن — شريك العقاري',
    summary:
      'منصة شريك العقاري (ShareEK) هي سوق عقاري مصري يربط الملاك والمطورين والباحثين عن العقارات في 27 محافظة.',
  },
  '/privacy': {
    title: 'سياسة الخصوصية | ShareEK – شريك العقاري',
    description:
      'توضح سياسة الخصوصية في شريك العقاري كيفية جمع واستخدام وحماية بيانات الأعضاء والزوار ومستندات الإعلانات.',
    heading: 'سياسة الخصوصية',
    summary: 'ضوابط حماية بيانات الأعضاء والاستفسارات والمستندات الخاصة على منصة شريك العقاري.',
  },
  '/terms': {
    title: 'الشروط والأحكام | ShareEK – شريك العقاري',
    description:
      'الضوابط القانونية والتنظيمية لاستخدام منصة شريك العقاري ونشر الإعلانات العقارية والباقات.',
    heading: 'الشروط والأحكام',
    summary: 'الأحكام المنظمة لاستخدام منصة ShareEK – شريك العقاري والتزامات المعلنين.',
  },
  '/disclaimer': {
    title: 'إخلاء المسؤولية | ShareEK – شريك العقاري',
    description:
      'بيان حدود مسؤولية منصة شريك العقاري باعتبارها وسيطاً إعلانياً وتقنياً لعرض العقارات في مصر.',
    heading: 'إخلاء المسؤولية',
    summary: 'توضيح حدود المسؤولية الإعلانية والتقنية وأهمية التحقق القانوني قبل التعاقد.',
  },
  '/ad-policy': {
    title: 'سياسة الإعلانات والمحتوى المنشور | ShareEK – شريك العقاري',
    description:
      'القواعد المنظمة لقبول ومراجعة ونشر الإعلانات والصور العقارية على منصة شريك العقاري.',
    heading: 'سياسة الإعلانات والمحتوى المنشور',
    summary: 'ضوابط دقة بيانات العقار والصور وفصل إعلانات الأفراد عن طروحات الدولة.',
  },
  '/contact': {
    title: 'تواصل معنا | ShareEK – شريك العقاري',
    description:
      'تواصل مع إدارة منصة شريك العقاري للاستفسارات الإدارية ومتابعة تفعيل الباقات المدفوعة والمراسلات القانونية.',
    heading: 'تواصل معنا — شريك العقاري',
    summary: 'قنوات التواصل الرسمية مع إدارة منصة شريك العقاري عبر نموذج المراسلة أو واتساب.',
  },
};

function readHtmlShellTemplate(): string {
  const candidates = [
    path.resolve(process.cwd(), 'dist', 'index.html'),
    path.resolve(process.cwd(), 'index.html'),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8');
    }
  }
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ShareEK – شريك العقاري</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;
}

export function injectMetaAndContentIntoHtml(
  templateHtml: string,
  meta: RenderedPageMeta,
  seo: SeoSettings
): string {
  const cleanTitle = escapeHtml(meta.title);
  const cleanDescription = escapeHtml(truncateSeoText(meta.description, 160));
  const canonicalUrl = escapeHtml(buildCanonicalUrl(meta.canonicalPath, seo.canonicalOrigin));
  const ogImageUrl = escapeHtml(resolveOgImageUrl(meta.ogImage, seo.canonicalOrigin));
  const ogImageAlt = escapeHtml(meta.ogImageAlt || meta.title);
  const robots = escapeHtml(meta.robots);
  const siteName = escapeHtml(seo.siteName);

  // Strip static default head tags so scrapers see only the exact page tags
  let cleaned = templateHtml
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\s+[^>]*name=["'](?:description|robots|twitter:[^"']+)["'][^>]*\/?>/gi, '')
    .replace(/<meta\s+[^>]*property=["']og:[^"']+["'][^>]*\/?>/gi, '')
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*\/?>/gi, '')
    .replace(/<script\s+[^>]*id=["']shareek-jsonld["'][^>]*>[\s\S]*?<\/script>/gi, '');

  const headTags = [
    `<title>${cleanTitle}</title>`,
    `<meta name="description" content="${cleanDescription}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<link rel="canonical" href="${canonicalUrl}" />`,
    `<meta property="og:site_name" content="${siteName}" />`,
    `<meta property="og:locale" content="ar_EG" />`,
    `<meta property="og:title" content="${cleanTitle}" />`,
    `<meta property="og:description" content="${cleanDescription}" />`,
    `<meta property="og:url" content="${canonicalUrl}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:image" content="${ogImageUrl}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${ogImageAlt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${cleanTitle}" />`,
    `<meta name="twitter:description" content="${cleanDescription}" />`,
    `<meta name="twitter:image" content="${ogImageUrl}" />`,
    `<meta name="twitter:image:alt" content="${ogImageAlt}" />`,
    meta.jsonLd
      ? `<script type="application/ld+json" id="shareek-jsonld">${serializeJsonLdSafe(
          meta.jsonLd
        )}</script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  cleaned = cleaned.replace('</head>', `    ${headTags}\n  </head>`);
  cleaned = cleaned.replace(
    '<div id="root"></div>',
    `<div id="root">${meta.bodyHtml}</div>`
  );
  return cleaned;
}

export async function resolveRenderedPage(requestUrl: string): Promise<{
  html: string;
  statusCode: number;
  isNoIndex: boolean;
}> {
  const parsed = new URL(requestUrl || '/', CANONICAL_ORIGIN);
  const rawPathQuery = parsed.searchParams.get('path');
  const rawTarget = rawPathQuery
    ? rawPathQuery.startsWith('/')
      ? rawPathQuery
      : `/${rawPathQuery}`
    : `${parsed.pathname}${parsed.search}`;

  const targetUrl = new URL(rawTarget, CANONICAL_ORIGIN);
  if (rawPathQuery) {
    for (const [k, v] of parsed.searchParams.entries()) {
      if (k !== 'path' && !targetUrl.searchParams.has(k)) {
        targetUrl.searchParams.append(k, v);
      }
    }
  }
  const pathname = normalizeCanonicalPath(targetUrl.pathname);
  const seo = await fetchSeoSettingsServer();
  const defaultOg = resolveOgImageUrl(seo.defaultOgImageUrl, seo.canonicalOrigin);
  const defaultRobots = seo.allowPublicIndexing
    ? 'index, follow, max-image-preview:large, max-snippet:-1'
    : 'noindex, nofollow';

  let meta: RenderedPageMeta | null = null;

  // 1. Private / Admin / Auth routes -> strict noindex
  if (
    PRIVATE_NOINDEX_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    meta = {
      statusCode: 200,
      title: `${seo.siteName} | صفحة خاصة`,
      description: 'صفحة خاصة لإدارة الحساب أو الإعلانات على منصة شريك العقاري.',
      canonicalPath: pathname,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: defaultOg,
      ogImageAlt: seo.siteName,
      bodyHtml: `<main dir="rtl"><h1>${escapeHtml(seo.siteName)}</h1><p>صفحة خاصة.</p></main>`,
    };
  }

  // 2. Homepage
  if (!meta && pathname === '/') {
    const locations = await fetchActiveLocationsServer();
    const govLinks = locations
      .filter((l) => l.level === 'governorate' && l.slug)
      .slice(0, 27)
      .map((g) => `<li><a href="/gov/${escapeHtml(g.slug)}">عقارات ${escapeHtml(g.name_ar)}</a></li>`)
      .join('');

    meta = {
      statusCode: 200,
      title: seo.defaultTitle,
      description: seo.defaultDescription,
      canonicalPath: '/',
      robots: defaultRobots,
      ogType: 'website',
      ogImage: defaultOg,
      ogImageAlt: seo.siteName,
      jsonLd: [buildOrganizationJsonLd(seo), buildWebsiteJsonLd(seo)],
      bodyHtml: `<main dir="rtl">
        <h1>ابحث عن عقارك المناسب في مصر أو أعلن عنه بوضوح وموثوقية</h1>
        <p>${escapeHtml(seo.defaultDescription)}</p>
        <nav aria-label="روابط رئيسية">
          <a href="/search">بحث العقارات</a> ·
          <a href="/locations">المحافظات والمدن الجديدة</a> ·
          <a href="/projects">مشاريع الدولة الرسمية</a>
        </nav>
        ${govLinks ? `<ul>${govLinks}</ul>` : ''}
      </main>`,
    };
  }

  // 3. Property details (/properties/:idOrSlug)
  if (!meta && pathname.startsWith('/properties/')) {
    const identifier = decodeURIComponent(pathname.slice('/properties/'.length));
    const property = await fetchPublishedPropertyServer(identifier);

    if (!property) {
      meta = {
        statusCode: 404,
        title: `العقار غير موجود | ${seo.siteName}`,
        description: 'الإعلان العقاري المطلوب غير متوفر حالياً أو انتهت مدة نشره.',
        canonicalPath: pathname,
        robots: 'noindex, nofollow',
        ogType: 'website',
        ogImage: defaultOg,
        ogImageAlt: seo.siteName,
        bodyHtml: `<main dir="rtl"><h1>العقار غير موجود</h1><p><a href="/search">العودة إلى البحث</a></p></main>`,
      };
    } else {
      const canonicalPath = buildPropertyPath(property);
      const seoTitle = buildPropertySeoTitle(property, seo.siteTagline);
      const seoDesc = buildPropertyMetaDescription(property);
      const ogImage = buildPropertySocialImageUrl(property, seo);
      const altText = property.media[0]?.altText?.trim() || buildPropertyImageAlt(property, 0);
      const priceText = formatEgpPrice(property.priceEgp, property.purpose);
      const areaText = formatAreaSqm(property.areaSqm);
      const catLabel = CATEGORY_LABELS[property.category] ?? '';
      const purposeLabel = PURPOSE_LABELS[property.purpose] ?? '';
      const condLabel = CONDITION_LABELS[property.condition] ?? '';

      meta = {
        statusCode: 200,
        title: seoTitle,
        description: seoDesc,
        canonicalPath,
        robots: defaultRobots,
        ogType: 'article',
        ogImage,
        ogImageAlt: altText,
        jsonLd: [
          buildPropertyJsonLd(property, seo),
          buildBreadcrumbJsonLd(
            [
              { name: 'الرئيسية', path: '/' },
              { name: 'بحث العقارات', path: '/search' },
              { name: property.title, path: canonicalPath },
            ],
            seo.canonicalOrigin
          ),
        ],
        bodyHtml: `<main dir="rtl">
          <article>
            <h1>${escapeHtml(property.title)}</h1>
            <p>${escapeHtml(catLabel)} ${escapeHtml(purposeLabel)} — ${escapeHtml(condLabel)}</p>
            <p>السعر: ${escapeHtml(priceText)} | المساحة: ${escapeHtml(areaText)}</p>
            <p>الموقع: ${escapeHtml(property.governorateName)}${
              property.cityName !== '—' ? ` — ${escapeHtml(property.cityName)}` : ''
            }</p>
            <img src="${escapeHtml(ogImage)}" alt="${escapeHtml(altText)}" />
            <p>${escapeHtml(property.description)}</p>
          </article>
        </main>`,
      };
    }
  }

  // 4. Locations Directory (/locations)
  if (!meta && pathname === '/locations') {
    const locations = await fetchActiveLocationsServer();
    const govs = locations.filter((l) => l.level === 'governorate' && l.slug);
    const listHtml = govs
      .map((g) => `<li><a href="/gov/${escapeHtml(g.slug)}">عقارات ${escapeHtml(g.name_ar)}</a></li>`)
      .join('');

    meta = {
      statusCode: 200,
      title: `عقارات محافظات مصر والمدن الجديدة | ${seo.siteName}`,
      description:
        'تصفح العقارات المتاحة للبيع والإيجار في جميع محافظات مصر الـ 27 والمدن العمرانية الجديدة.',
      canonicalPath: '/locations',
      robots: defaultRobots,
      ogType: 'website',
      ogImage: defaultOg,
      ogImageAlt: seo.siteName,
      jsonLd: buildBreadcrumbJsonLd(
        [
          { name: 'الرئيسية', path: '/' },
          { name: 'المحافظات والمدن الجديدة', path: '/locations' },
        ],
        seo.canonicalOrigin
      ),
      bodyHtml: `<main dir="rtl"><h1>عقارات جميع محافظات مصر والمدن الجديدة</h1><ul>${listHtml}</ul></main>`,
    };
  }

  // 5. Governorate / City Landing Pages (/gov/:govSlug and /gov/:govSlug/:citySlug)
  if (!meta && pathname.startsWith('/gov/')) {
    const segments = pathname.slice('/gov/'.length).split('/').filter(Boolean);
    const govSlug = decodeURIComponent(segments[0] || '');
    const citySlug = segments[1] ? decodeURIComponent(segments[1]) : undefined;
    const locations = await fetchActiveLocationsServer();

    const gov = locations.find(
      (l) => l.level === 'governorate' && (l.slug === govSlug || l.id === govSlug)
    );
    const city =
      gov && citySlug
        ? locations.find(
            (l) =>
              l.level === 'city' &&
              l.parent_id === gov.id &&
              (l.slug === citySlug || l.id === citySlug)
          )
        : undefined;

    if (!gov || (citySlug && !city) || segments.length > 2) {
      meta = {
        statusCode: 404,
        title: `المنطقة غير موجودة | ${seo.siteName}`,
        description: 'المنطقة المطلوبة غير متوفرة حالياً.',
        canonicalPath: '/locations',
        robots: 'noindex, nofollow',
        ogType: 'website',
        ogImage: defaultOg,
        ogImageAlt: seo.siteName,
        bodyHtml: `<main dir="rtl"><h1>المنطقة غير موجودة</h1><p><a href="/locations">تصفح المحافظات</a></p></main>`,
      };
    } else {
      const pageNum = Math.max(1, Number(targetUrl.searchParams.get('page') || '1') || 1);
      const props = await fetchPublishedPropertiesByLocationServer(gov.id, city?.id, 12);
      const canonicalPath = city
        ? `/gov/${gov.slug}/${city.slug}`
        : `/gov/${gov.slug}`;
      const title = city
        ? `عقارات للبيع والإيجار في ${city.name_ar}، ${gov.name_ar} | شريك العقاري`
        : `عقارات للبيع والإيجار في ${gov.name_ar} | شريك العقاري`;
      const description = city
        ? `تصفح أحدث الشقق والفيلات والأراضي والمحلات والمقار الإدارية المتاحة للبيع والإيجار في ${city.name_ar}، محافظة ${gov.name_ar} على منصة شريك العقاري.`
        : `اكتشف العقارات المتاحة للبيع والإيجار والاستثمار في محافظة ${gov.name_ar} ومراكزها ومدنها عبر منصة شريك العقاري.`;

      const crumbs = [
        { name: 'الرئيسية', path: '/' },
        { name: 'المحافظات والمدن', path: '/locations' },
        { name: gov.name_ar, path: `/gov/${gov.slug}` },
        ...(city ? [{ name: city.name_ar, path: canonicalPath }] : []),
      ];

      const propLinks = props
        .map(
          (p) =>
            `<li><a href="${escapeHtml(buildPropertyPath(p))}">${escapeHtml(p.title)}</a> — ${escapeHtml(
              formatEgpPrice(p.priceEgp, p.purpose)
            )}</li>`
        )
        .join('');

      meta = {
        statusCode: 200,
        title,
        description,
        canonicalPath,
        robots: !seo.allowPublicIndexing
          ? 'noindex, nofollow'
          : pageNum > 1
            ? 'noindex, follow'
            : defaultRobots,
        ogType: 'website',
        ogImage: defaultOg,
        ogImageAlt: title,
        jsonLd: buildBreadcrumbJsonLd(crumbs, seo.canonicalOrigin),
        bodyHtml: `<main dir="rtl">
          <h1>${escapeHtml(
            city
              ? `عقارات للبيع والإيجار في ${city.name_ar} — ${gov.name_ar}`
              : `عقارات للبيع والإيجار في ${gov.name_ar}`
          )}</h1>
          <p>${escapeHtml(description)}</p>
          ${propLinks ? `<ul>${propLinks}</ul>` : '<p>تصفح أحدث العروض العقارية المتاحة.</p>'}
        </main>`,
      };
    }
  }

  // 6. Search Page (/search)
  if (!meta && pathname === '/search') {
    const hasParams = Array.from(targetUrl.searchParams.keys()).length > 0;
    meta = {
      statusCode: 200,
      title: `بحث العقارات للبيع والإيجار في مصر | ${seo.siteName}`,
      description:
        'ابحث عن الشقق والفيلات والأراضي والمحال التجارية والمقار الإدارية في جميع محافظات مصر والمدن الجديدة.',
      canonicalPath: '/search',
      robots: !seo.allowPublicIndexing
        ? 'noindex, nofollow'
        : hasParams
          ? 'noindex, follow'
          : defaultRobots,
      ogType: 'website',
      ogImage: defaultOg,
      ogImageAlt: seo.siteName,
      jsonLd: buildBreadcrumbJsonLd(
        [
          { name: 'الرئيسية', path: '/' },
          { name: 'بحث العقارات', path: '/search' },
        ],
        seo.canonicalOrigin
      ),
      bodyHtml: `<main dir="rtl"><h1>بحث العقارات في مصر</h1><p>تصفية الإعلانات العقارية حسب المحافظة والمدينة والسعر والمساحة.</p></main>`,
    };
  }

  // 7. Static Public Informational & Legal Pages
  if (!meta && STATIC_PUBLIC_PAGE_META[pathname]) {
    const info = STATIC_PUBLIC_PAGE_META[pathname];
    meta = {
      statusCode: 200,
      title: info.title,
      description: info.description,
      canonicalPath: pathname,
      robots: defaultRobots,
      ogType: 'website',
      ogImage: defaultOg,
      ogImageAlt: info.title,
      jsonLd: buildBreadcrumbJsonLd(
        [
          { name: 'الرئيسية', path: '/' },
          { name: info.heading, path: pathname },
        ],
        seo.canonicalOrigin
      ),
      bodyHtml: `<main dir="rtl"><h1>${escapeHtml(info.heading)}</h1><p>${escapeHtml(
        info.summary
      )}</p></main>`,
    };
  }

  // 8. Unknown 404 Route
  if (!meta) {
    meta = {
      statusCode: 404,
      title: `الصفحة غير موجودة (404) | ${seo.siteName}`,
      description: 'الصفحة المطلوبة غير موجودة أو تم نقلها على منصة شريك العقاري.',
      canonicalPath: '/404',
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: defaultOg,
      ogImageAlt: seo.siteName,
      bodyHtml: `<main dir="rtl"><h1>الصفحة غير موجودة</h1><p><a href="/">العودة للرئيسية</a></p></main>`,
    };
  }

  const template = readHtmlShellTemplate();
  const html = injectMetaAndContentIntoHtml(template, meta, seo);
  return {
    html,
    statusCode: meta.statusCode,
    isNoIndex: meta.robots.startsWith('noindex'),
  };
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
): Promise<void> {
  const result = await resolveRenderedPage(req.url || '/');
  res.statusCode = result.statusCode;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (result.isNoIndex || result.statusCode >= 400) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120, stale-while-revalidate=300');
  }
  res.end(result.html);
}
