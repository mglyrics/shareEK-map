import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, MapPin } from 'lucide-react';
import { PhaseNoticeBanner } from '../components/PhaseNoticeBanner';
import { PropertyCard } from '../components/PropertyCard';
import { SeoHead } from '../components/SeoHead';
import { useFavorites } from '../hooks/useFavorites';
import { getAllLocations, searchProperties, type PropertySearchResult } from '../services/propertyService';
import { DEFAULT_SEO_SETTINGS, getPublicSettings } from '../services/settingsService';
import type { LocationNode, SeoSettings } from '../types/database';
import { buildBreadcrumbJsonLd } from '../utils/seo';

export const LocationsDirectoryPage: React.FC = () => {
  const [locations, setLocations] = useState<LocationNode[]>([]);
  const [seoSettings, setSeoSettings] = useState<SeoSettings>(DEFAULT_SEO_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getAllLocations(), getPublicSettings()]).then(([locRes, settings]) => {
      if (!active) return;
      setLocations(locRes.items);
      setSchemaMissing(locRes.schemaMissing);
      setSeoSettings(settings.seo);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const governorates = useMemo(
    () => locations.filter((l) => l.level === 'governorate' && l.slug),
    [locations]
  );

  const citiesByGov = useMemo(() => {
    const map = new Map<string, LocationNode[]>();
    for (const loc of locations) {
      if (loc.level === 'city' && loc.parentId && loc.slug) {
        const list = map.get(loc.parentId) ?? [];
        list.push(loc);
        map.set(loc.parentId, list);
      }
    }
    return map;
  }, [locations]);

  const jsonLd = useMemo(
    () =>
      buildBreadcrumbJsonLd(
        [
          { name: 'الرئيسية', path: '/' },
          { name: 'محافظات مصر والمدن الجديدة', path: '/locations' },
        ],
        seoSettings.canonicalOrigin
      ),
    [seoSettings.canonicalOrigin]
  );

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead
        title="عقارات محافظات مصر والمدن الجديدة | ShareEK – شريك العقاري"
        description="تصفح العقارات المتاحة للبيع والإيجار في جميع محافظات مصر الـ 27 والمدن العمرانية الجديدة مثل القاهرة الجديدة والشيخ زايد والعاصمة الإدارية و6 أكتوبر."
        canonicalPath="/locations"
        jsonLd={jsonLd}
        seoSettings={seoSettings}
      />

      <nav aria-label="مسار التنقل" className="mb-5 flex items-center gap-2 text-xs text-slate-500">
        <Link to="/" className="hover:text-navy-900">
          الرئيسية
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-navy-900">المحافظات والمدن الجديدة</span>
      </nav>

      <header className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
          عقارات جميع محافظات مصر والمدن الجديدة
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          اختر المحافظة أو المدينة للاطلاع على الإعلانات العقارية المنشورة والوحدات السكنية
          والتجارية والإدارية والأراضي المتاحة حالياً على منصة شريك العقاري.
        </p>
      </header>

      {schemaMissing ? (
        <div className="mt-6">
          <PhaseNoticeBanner
            title="قائمة المواقع بانتظار تنفيذ قاعدة البيانات"
            description="بعد تشغيل ملفات SQL في Supabase ستظهر جميع المحافظات والمدن المفعّلة تلقائياً."
          />
        </div>
      ) : null}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-40 animate-pulse rounded-xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {governorates.map((gov) => {
            const cities = citiesByGov.get(gov.id) ?? [];
            return (
              <section
                key={gov.id}
                className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-navy-900">
                    <Link
                      to={`/gov/${gov.slug}`}
                      className="inline-flex items-center gap-2 hover:text-emerald-700"
                    >
                      <MapPin className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      <span>عقارات {gov.nameAr}</span>
                    </Link>
                  </h2>
                  <Link
                    to={`/gov/${gov.slug}`}
                    className="text-xs font-bold text-emerald-700 hover:underline"
                  >
                    عرض الكل
                  </Link>
                </div>

                {cities.length > 0 ? (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {cities.map((city) => (
                      <li key={city.id}>
                        <Link
                          to={`/gov/${gov.slug}/${city.slug}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-navy-900 transition-colors hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800"
                        >
                          {city.isNewUrbanCommunity ? (
                            <Building2 className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                          ) : null}
                          <span>{city.nameAr}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">
                    تصفح جميع الإعلانات العقارية المتاحة داخل نطاق محافظة {gov.nameAr}.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const GovernorateListingsPage: React.FC = () => {
  const { govSlug, citySlug } = useParams<{ govSlug: string; citySlug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isFavorite, toggleFavorite } = useFavorites();

  const currentPage = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [locations, setLocations] = useState<LocationNode[]>([]);
  const [seoSettings, setSeoSettings] = useState<SeoSettings>(DEFAULT_SEO_SETTINGS);
  const [results, setResults] = useState<PropertySearchResult>({
    items: [],
    totalCount: 0,
    totalPages: 1,
    usingVisualExamples: false,
    schemaMissing: false,
    error: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([getAllLocations(), getPublicSettings()]).then(async ([locRes, settings]) => {
      if (!active) return;
      setLocations(locRes.items);
      setSeoSettings(settings.seo);

      const gov = locRes.items.find(
        (l) => l.level === 'governorate' && (l.slug === govSlug || l.id === govSlug)
      );
      const city =
        gov && citySlug
          ? locRes.items.find(
              (l) =>
                l.level === 'city' &&
                l.parentId === gov.id &&
                (l.slug === citySlug || l.id === citySlug)
            )
          : undefined;

      if (!gov || (citySlug && !city)) {
        setResults({
          items: [],
          totalCount: 0,
          totalPages: 1,
          usingVisualExamples: false,
          schemaMissing: locRes.schemaMissing,
          error: null,
        });
        setLoading(false);
        return;
      }

      const searchRes = await searchProperties({
        query: '',
        purpose: 'all',
        category: 'all',
        governorateId: gov.id,
        cityId: city?.id,
        sortBy: 'newest',
        page: currentPage,
        pageSize: 12,
      });

      if (!active) return;
      setResults(searchRes);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [govSlug, citySlug, currentPage]);

  const gov = useMemo(
    () =>
      locations.find(
        (l) => l.level === 'governorate' && (l.slug === govSlug || l.id === govSlug)
      ),
    [locations, govSlug]
  );

  const city = useMemo(
    () =>
      gov && citySlug
        ? locations.find(
            (l) =>
              l.level === 'city' &&
              l.parentId === gov.id &&
              (l.slug === citySlug || l.id === citySlug)
          )
        : undefined,
    [locations, gov, citySlug]
  );

  const siblingCities = useMemo(() => {
    if (!gov) return [];
    return locations.filter((l) => l.level === 'city' && l.parentId === gov.id && l.slug);
  }, [locations, gov]);

  const locationNotFound = !loading && (!gov || Boolean(citySlug && !city));
  const canonicalPath = gov
    ? city && city.slug
      ? `/gov/${gov.slug || gov.id}/${city.slug}`
      : `/gov/${gov.slug || gov.id}`
    : '/locations';

  const pageTitle = locationNotFound
    ? 'المنطقة غير موجودة | ShareEK – شريك العقاري'
    : city && gov
      ? `عقارات للبيع والإيجار في ${city.nameAr}، ${gov.nameAr} | شريك العقاري`
      : gov
        ? `عقارات للبيع والإيجار في ${gov.nameAr} | شريك العقاري`
        : 'عقارات المحافظات | شريك العقاري';

  const pageDescription = locationNotFound
    ? 'الصفحة الجغرافية المطلوبة غير متوفرة حالياً.'
    : city && gov
      ? `تصفح أحدث الشقق والفيلات والأراضي والمحلات والمقار الإدارية المتاحة للبيع والإيجار في ${city.nameAr}، محافظة ${gov.nameAr} على منصة شريك العقاري.`
      : gov
        ? `اكتشف العقارات المتاحة للبيع والإيجار والاستثمار في محافظة ${gov.nameAr} ومراكزها ومدنها عبر منصة شريك العقاري.`
        : seoSettings.defaultDescription;

  const jsonLd = useMemo(() => {
    if (!gov) return undefined;
    const crumbs = [
      { name: 'الرئيسية', path: '/' },
      { name: 'المحافظات والمدن', path: '/locations' },
      { name: gov.nameAr, path: `/gov/${gov.slug || gov.id}` },
    ];
    if (city) {
      crumbs.push({
        name: city.nameAr,
        path: `/gov/${gov.slug || gov.id}/${city.slug || city.id}`,
      });
    }
    return buildBreadcrumbJsonLd(crumbs, seoSettings.canonicalOrigin);
  }, [gov, city, seoSettings.canonicalOrigin]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
        <SeoHead
          title={pageTitle}
          description={pageDescription}
          canonicalPath={canonicalPath}
          seoSettings={seoSettings}
        />
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
      </div>
    );
  }

  if (locationNotFound || !gov) {
    return (
      <div className="mx-auto max-w-[960px] px-4 py-16 text-center sm:px-6">
        <SeoHead
          title={pageTitle}
          description={pageDescription}
          canonicalPath="/locations"
          noindex
          seoSettings={seoSettings}
        />
        <h1 className="text-2xl font-extrabold text-navy-900">المنطقة غير موجودة</h1>
        <p className="mt-2 text-sm text-slate-600">
          لم نتمكن من العثور على المحافظة أو المدينة المطلوبة في دليل المناطق المفعّلة.
        </p>
        <Link
          to="/locations"
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>عرض جميع المحافظات والمدن</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <SeoHead
        title={pageTitle}
        description={pageDescription}
        canonicalPath={canonicalPath}
        robots={
          currentPage > 1
            ? 'noindex, follow'
            : 'index, follow, max-image-preview:large, max-snippet:-1'
        }
        jsonLd={jsonLd}
        seoSettings={seoSettings}
      />

      {/* Breadcrumbs */}
      <nav aria-label="مسار التنقل" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <Link to="/" className="hover:text-navy-900">
          الرئيسية
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/locations" className="hover:text-navy-900">
          المحافظات والمدن
        </Link>
        <span aria-hidden="true">/</span>
        {city ? (
          <>
            <Link to={`/gov/${gov.slug || gov.id}`} className="hover:text-navy-900">
              {gov.nameAr}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-navy-900">{city.nameAr}</span>
          </>
        ) : (
          <span className="font-semibold text-navy-900">{gov.nameAr}</span>
        )}
      </nav>

      <header className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
          {city ? `عقارات للبيع والإيجار في ${city.nameAr} — ${gov.nameAr}` : `عقارات للبيع والإيجار في ${gov.nameAr}`}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          {pageDescription}
        </p>

        {/* Quick Purpose Filters & Links */}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            to={`/search?gov=${encodeURIComponent(gov.id)}&purpose=sale`}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-navy-900 hover:border-emerald-600 hover:text-emerald-700"
          >
            عقارات للبيع في {city ? city.nameAr : gov.nameAr}
          </Link>
          <Link
            to={`/search?gov=${encodeURIComponent(gov.id)}&purpose=rent`}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-navy-900 hover:border-emerald-600 hover:text-emerald-700"
          >
            عقارات للإيجار في {city ? city.nameAr : gov.nameAr}
          </Link>
          <Link
            to="/ads/new"
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            أضف عقارك في {city ? city.nameAr : gov.nameAr}
          </Link>
        </div>

        {/* Crawlable Sibling Cities / Districts */}
        {siblingCities.length > 0 ? (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h2 className="text-xs font-bold text-slate-500">
              المدن والمناطق المفعّلة في {gov.nameAr}:
            </h2>
            <ul className="mt-2.5 flex flex-wrap gap-2">
              <li>
                <Link
                  to={`/gov/${gov.slug || gov.id}`}
                  className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    !city
                      ? 'border-navy-900 bg-navy-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-navy-900 hover:border-emerald-500'
                  }`}
                >
                  كل {gov.nameAr}
                </Link>
              </li>
              {siblingCities.map((c) => {
                const isActive = city?.id === c.id;
                return (
                  <li key={c.id}>
                    <Link
                      to={`/gov/${gov.slug || gov.id}/${c.slug}`}
                      className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        isActive
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-navy-900 hover:border-emerald-500 hover:text-emerald-700'
                      }`}
                    >
                      {c.nameAr}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </header>

      <div className="mt-6 flex items-center justify-between text-sm font-semibold text-navy-900 tabular-nums">
        <span>إجمالي العقارات المتاحة: {results.totalCount}</span>
      </div>

      {results.items.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {results.items.map((property) => (
            <PropertyCard
              key={property.id}
              property={property}
              isFavorite={isFavorite(property.id)}
              onToggleFavorite={(id) => void toggleFavorite(id)}
            />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-10 text-center">
          <h2 className="text-lg font-bold text-navy-900">
            لا توجد إعلانات منشورة حالياً في {city ? city.nameAr : gov.nameAr}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            يمكنك تصفح العقارات في باقي المحافظات أو إضافة إعلانك العقاري الأول في هذه المنطقة مجاناً.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              to="/locations"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-navy-900 hover:bg-slate-50"
            >
              تصفح جميع المحافظات
            </Link>
            <Link
              to="/ads/new"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
            >
              إضافة إعلان جديد
            </Link>
          </div>
        </div>
      )}

      {results.totalPages > 1 ? (
        <nav
          aria-label="ترقيم صفحات المنطقة"
          className="mt-8 flex items-center justify-center gap-2"
        >
          {Array.from({ length: results.totalPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => {
                if (pageNum <= 1) {
                  setSearchParams({});
                } else {
                  setSearchParams({ page: String(pageNum) });
                }
              }}
              aria-current={currentPage === pageNum ? 'page' : undefined}
              className={`h-10 min-w-[40px] rounded-lg border px-3 text-sm font-bold tabular-nums ${
                currentPage === pageNum
                  ? 'border-navy-900 bg-navy-900 text-white'
                  : 'border-slate-300 bg-white text-navy-900 hover:bg-slate-50'
              }`}
            >
              {pageNum}
            </button>
          ))}
        </nav>
      ) : null}
    </div>
  );
};
