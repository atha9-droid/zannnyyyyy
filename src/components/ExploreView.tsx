import React, { useEffect, useState } from 'react';
import { GitCompareArrows, Heart, Search, X } from 'lucide-react';
import type { EnrichedProduct, ProductCategory } from '../shared/types';
import { apiFetch } from '../lib/api';
import { cn, formatDateShort, formatINR } from '../lib/utils';
import { EmptyState, ProductImage, SkeletonCard, formatAvailabilityLabel } from './ui/Primitives';

export function ExploreView({
  categories,
  initialCategory,
  favouriteIds,
  compareIds,
  onSelectProduct,
  onToggleFavourite,
  onToggleCompare,
}: {
  categories: ProductCategory[];
  initialCategory: string;
  favouriteIds: Set<string>;
  compareIds: Set<string>;
  onSelectProduct: (product: EnrichedProduct) => void;
  onToggleFavourite: (id: string) => void;
  onToggleCompare: (product: EnrichedProduct) => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<EnrichedProduct[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [brand, setBrand] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('recommended');

  const [products, setProducts] = useState<EnrichedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCategory(initialCategory || 'all');
  }, [initialCategory]);

  // Fetch filtered products from PostgreSQL backend
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (selectedCategory !== 'all') params.set('category', selectedCategory);
        if (brand !== 'all') params.set('brand', brand);
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (maxPrice) params.set('maxPrice', maxPrice);
        params.set('sort', sort);
        const res = await apiFetch<{ products: EnrichedProduct[] }>(`/api/products?${params.toString()}`);
        if (active) setProducts(res.products);
      } catch (err: any) {
        if (active) setError(err.message || 'Unable to load catalog.');
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = setTimeout(load, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [selectedCategory, brand, searchQuery, maxPrice, sort]);

  // Live autocomplete endpoint
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ products: EnrichedProduct[] }>(
          `/api/products/search?q=${encodeURIComponent(searchQuery.trim())}&limit=5`
        );
        if (active) setSuggestions(res.products);
      } catch {
        // ignore autocomplete errors
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const brands = Array.from(new Set(products.map((p) => p.brand))).sort();

  const categoryTabs = [
    { slug: 'all', name: 'All Hardware' },
    { slug: 'devices', name: 'All Devices' },
    { slug: 'components', name: 'All PC Components' },
    ...categories.map((c) => ({ slug: c.slug, name: c.name })),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight">
            {selectedCategory === 'components' ? 'PC Hardware Components' : 'Explore Devices & Hardware'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Search verified specifications, Indian INR street prices, and benchmark indices across all 15 categories.
          </p>
        </div>

        {/* Global Search with Autocomplete */}
        <div className="relative w-full lg:w-96">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D121E] px-3.5 py-2.5 focus-within:border-blue-500">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search models, RTX 4060, Ryzen 7600, OLED..."
              className="w-full bg-transparent text-sm text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute inset-x-0 top-full mt-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] shadow-xl z-30 divide-y divide-slate-100 dark:divide-slate-800">
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onMouseDown={() => onSelectProduct(s)}
                  className="w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{s.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                      {s.brand} · {s.categorySlug}
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-blue-600 dark:text-cyan-400 shrink-0">
                    {formatINR(s.bestPrice?.priceInr)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {categoryTabs.map((tab) => (
          <button
            key={tab.slug}
            type="button"
            onClick={() => {
              setSelectedCategory(tab.slug);
              setBrand('all');
            }}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
              selectedCategory === tab.slug
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-[#0D121E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500/60'
            )}
          >
            {tab.name}
          </button>
        ))}
      </div>

      {/* Filter & Sort Controls */}
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E]">
        <select
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          aria-label="Filter by brand"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-1.5 text-xs text-slate-950 dark:text-white"
        >
          <option value="all">All Brands</option>
          {brands.map((b) => (
            <option key={b} value={b.toLowerCase()}>
              {b}
            </option>
          ))}
        </select>

        <input
          type="number"
          step={5000}
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="Max Price (₹)"
          className="w-36 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-1.5 text-xs font-mono tabular-nums text-slate-950 dark:text-white"
        />

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort products"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-1.5 text-xs text-slate-950 dark:text-white"
        >
          <option value="recommended">Sort: Featured</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="performance">Benchmark Performance</option>
          <option value="rating">Verified Rating</option>
        </select>

        <span className="ml-auto text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {products.length} verified item{products.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : error ? (
        <EmptyState title="Unable to load catalog" description={error} />
      ) : products.length === 0 ? (
        <EmptyState
          title="No matching hardware found"
          description="Try clearing your price cap, brand filter, or search query."
          actionLabel="Reset Filters"
          onAction={() => {
            setSelectedCategory('all');
            setBrand('all');
            setMaxPrice('');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const avail = formatAvailabilityLabel(product.bestPrice?.availability);
            return (
              <div
                key={product.id}
                className="group rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  onClick={() => onSelectProduct(product)}
                  className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-[#131928] cursor-pointer"
                >
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    category={product.categorySlug}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{product.brand}</span>
                      <span>·</span>
                      <span className={avail.tone}>{avail.text}</span>
                      {product.benchmark && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums">Idx {product.benchmark.gamingIndex}</span>
                        </>
                      )}
                    </div>
                    <button
                      onClick={() => onSelectProduct(product)}
                      className="mt-1.5 text-left text-base font-semibold text-slate-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 line-clamp-2 cursor-pointer"
                    >
                      {product.name}
                    </button>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {product.shortSummary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                        {formatINR(product.bestPrice?.priceInr)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {product.bestPrice?.retailerName} · {formatDateShort(product.bestPrice?.verifiedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onToggleCompare(product)}
                        title="Compare"
                        className={cn(
                          'p-2 rounded-lg border transition-colors cursor-pointer',
                          compareIds.has(product.id)
                            ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-500'
                            : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        )}
                      >
                        <GitCompareArrows className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onToggleFavourite(product.id)}
                        title="Favourite"
                        className={cn(
                          'p-2 rounded-lg border transition-colors cursor-pointer',
                          favouriteIds.has(product.id)
                            ? 'border-rose-500/60 bg-rose-500/10 text-rose-500'
                            : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        )}
                      >
                        <Heart className={cn('w-4 h-4', favouriteIds.has(product.id) && 'fill-current')} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
