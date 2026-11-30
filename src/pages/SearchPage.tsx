import React from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { PhaseNoticeBanner } from '../components/PhaseNoticeBanner';
import { PropertyCard } from '../components/PropertyCard';
import { SearchFilterBar } from '../components/SearchFilterBar';
import { SeoHead } from '../components/SeoHead';
import { useFavorites } from '../hooks/useFavorites';
import { usePropertySearch } from '../hooks/usePropertySearch';
import { PropertySearchFilters } from '../types/database';
import { PURPOSE_LABELS } from '../utils/formatters';
import { buildBreadcrumbJsonLd } from '../utils/seo';

export const SearchPage: React.FC = () => {
  const { filters, updateFilters, resetFilters, results, loading } = usePropertySearch();
  const { isFavorite, toggleFavorite } = useFavorites();

  const hasSearchFilters =
    Boolean(filters.query.trim()) ||
    filters.purpose !== 'all' ||
    filters.category !== 'all' ||
    (filters.governorateId && filters.governorateId !== 'all') ||
    Boolean(filters.cityId) ||
    typeof filters.minPrice === 'number' ||
    typeof filters.maxPrice === 'number' ||
    typeof filters.minArea === 'number' ||
    typeof filters.bedrooms === 'number' ||
    filters.sortBy !== 'newest' ||
    filters.page > 1;

  const purposeLabel =
    filters.purpose !== 'all' ? PURPOSE_LABELS[filters.purpose] : 'للبيع والإيجار';

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <SeoHead
        title={`بحث العقارات ${purposeLabel} في مصر | ShareEK – شريك العقاري`}
        description="ابحث عن الشقق والفيلات والأراضي والمحال التجارية والمقار الإدارية في جميع محافظات مصر والمدن الجديدة مع التصفية حسب السعر والمساحة والموقع."
        canonicalPath="/search"
        robots={
          hasSearchFilters
            ? 'noindex, follow'
            : 'index, follow, max-image-preview:large, max-snippet:-1'
        }
        jsonLd={buildBreadcrumbJsonLd([
          { name: 'الرئيسية', path: '/' },
          { name: 'بحث العقارات', path: '/search' },
        ])}
      />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
            بحث العقارات في مصر
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            صفّ النتائج حسب الغرض العقاري، الفئة، المحافظة، المدينة، السعر، والمساحة.
          </p>
        </div>
        <Link
          to="/locations"
          className="text-xs font-bold text-emerald-700 hover:underline"
        >
          تصفح حسب المحافظات والمدن الجديدة
        </Link>
      </div>

      {/* Primary Search Filter Bar */}
      <SearchFilterBar
        query={filters.query}
        purpose={filters.purpose}
        category={filters.category}
        governorateId={filters.governorateId}
        cityId={filters.cityId}
        onQueryChange={(query) => updateFilters({ query })}
        onPurposeChange={(purpose) => updateFilters({ purpose })}
        onCategoryChange={(category) => updateFilters({ category })}
        onGovernorateChange={(governorateId) => updateFilters({ governorateId })}
        onCityChange={(cityId) => updateFilters({ cityId })}
        submitLabel="تطبيق البحث"
      />

      {/* Secondary Numeric Filters + Sort */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
              <SlidersHorizontal className="h-4 w-4 text-slate-500" aria-hidden="true" />
              خيارات متقدمة:
            </span>

            <input
              type="number"
              min={0}
              aria-label="الحد الأدنى للسعر بالجنيه"
              placeholder="أقل سعر (ج.م)"
              value={filters.minPrice ?? ''}
              onChange={(e) =>
                updateFilters({
                  minPrice: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="h-10 w-36 rounded-lg border border-slate-300 px-3 text-xs text-navy-900 tabular-nums focus:border-emerald-600 focus:outline-none"
            />

            <input
              type="number"
              min={0}
              aria-label="الحد الأقصى للسعر بالجنيه"
              placeholder="أعلى سعر (ج.م)"
              value={filters.maxPrice ?? ''}
              onChange={(e) =>
                updateFilters({
                  maxPrice: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="h-10 w-36 rounded-lg border border-slate-300 px-3 text-xs text-navy-900 tabular-nums focus:border-emerald-600 focus:outline-none"
            />

            <input
              type="number"
              min={0}
              aria-label="الحد الأدنى للمساحة بالمتر المربع"
              placeholder="أقل مساحة (م²)"
              value={filters.minArea ?? ''}
              onChange={(e) =>
                updateFilters({
                  minArea: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="h-10 w-36 rounded-lg border border-slate-300 px-3 text-xs text-navy-900 tabular-nums focus:border-emerald-600 focus:outline-none"
            />

            <select
              aria-label="عدد غرف النوم"
              value={filters.bedrooms ?? ''}
              onChange={(e) =>
                updateFilters({
                  bedrooms: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-navy-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="">عدد الغرف: الكل</option>
              <option value="1">1 غرفة فأكثر</option>
              <option value="2">2 غرف فأكثر</option>
              <option value="3">3 غرف فأكثر</option>
              <option value="4">4 غرف فأكثر</option>
              <option value="5">5 غرف فأكثر</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <select
              aria-label="ترتيب النتائج"
              value={filters.sortBy}
              onChange={(e) =>
                updateFilters({
                  sortBy: e.target.value as PropertySearchFilters['sortBy'],
                })
              }
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-navy-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="newest">الأحدث نشراً</option>
              <option value="price_asc">السعر: من الأقل للأعلى</option>
              <option value="price_desc">السعر: من الأعلى للأقل</option>
              <option value="area_desc">المساحة: الأكبر أولاً</option>
            </select>

            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إعادة تعيين</span>
            </button>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy-900 tabular-nums">
          {loading ? 'جاري البحث في قاعدة البيانات...' : `عدد النتائج المتطابقة: ${results.totalCount}`}
        </p>
      </div>

      {results.schemaMissing ? (
        <div className="mt-4">
          <PhaseNoticeBanner
            title="قاعدة بيانات Supabase بانتظار تنفيذ ملفات الهجرة"
            description="الواجهة متصلة بمشروع Supabase، لكن جداول العقارات والمناطق لم تُنشأ بعد (Migrations 0001 - 0008). نفّذ ملفات SQL في Supabase Dashboard لعرض النتائج الحية."
          />
        </div>
      ) : null}

      {results.error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700">
          تعذر تحميل النتائج: {results.error}
        </div>
      ) : null}

      {/* Property Results Grid or Loading/Empty State */}
      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="h-80 animate-pulse rounded-xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : results.items.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {results.items.map((property) => (
            <PropertyCard
              key={property.id}
              property={property}
              isFavorite={isFavorite(property.id)}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-10 text-center">
          <h2 className="text-lg font-bold text-navy-900">لا توجد عقارات مطابقة لخيارات البحث</h2>
          <p className="mt-2 text-sm text-slate-600">
            جرّب توسيع نطاق السعر أو اختيار محافظة أخرى أو إعادة تعيين الفلاتر، أو أضف إعلاناً جديداً.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-navy-800"
            >
              عرض جميع العقارات المتاحة
            </button>
            <Link
              to="/ads/new"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
            >
              إضافة إعلان عقاري
            </Link>
          </div>
        </div>
      )}

      {/* Pagination */}
      {results.totalPages > 1 ? (
        <nav
          aria-label="ترقيم صفحات النتائج"
          className="mt-8 flex items-center justify-center gap-2"
        >
          {Array.from({ length: results.totalPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => updateFilters({ page: pageNum })}
              aria-current={filters.page === pageNum ? 'page' : undefined}
              className={`h-10 min-w-[40px] rounded-lg border px-3 text-sm font-bold tabular-nums ${
                filters.page === pageNum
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
