import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  GitCompareArrows,
  Heart,
  Info,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { EnrichedProduct, ProductCategory, RecommendationResponse } from '../shared/types';
import { apiFetch } from '../lib/api';
import { cn, formatDateShort, formatINR, isSafeHttpUrl } from '../lib/utils';
import { EmptyState, ProductImage, SkeletonCard, formatAvailabilityLabel } from './ui/Primitives';

const USAGE_OPTIONS = [
  'gaming',
  'coding',
  'college',
  'video-editing',
  '1080p',
  '1440p',
  '4k',
  'portability',
  'camera',
  'streaming',
  'workstation',
  'budget',
];

const QUICK_PROMPTS = [
  'I need a laptop under ₹60,000 for gaming, coding, college work and occasional video editing.',
  'Recommend a smartphone under ₹25,000 with strong battery and 5G gaming performance.',
  'Find the best GPU for 1440p gaming under ₹65,000.',
  'Suggest a lightweight laptop for programming and video editing under ₹1,15,000.',
];

export function AdvisorView({
  categories,
  initialPrompt,
  initialResponse,
  favouriteIds,
  compareIds,
  onClearInitialPrompt,
  onSelectProduct,
  onToggleFavourite,
  onToggleCompare,
  onTrackRetailerClick,
  onNotify,
}: {
  categories: ProductCategory[];
  initialPrompt: string | null;
  initialResponse: RecommendationResponse | null;
  favouriteIds: Set<string>;
  compareIds: Set<string>;
  onClearInitialPrompt: () => void;
  onSelectProduct: (product: EnrichedProduct) => void;
  onToggleFavourite: (id: string) => void;
  onToggleCompare: (product: EnrichedProduct) => void;
  onTrackRetailerClick: (productId: string, retailerId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [mode, setMode] = useState<'natural' | 'guided'>('natural');
  const [query, setQuery] = useState(
    initialPrompt || 'I need a laptop under ₹60,000 for gaming, coding, college work and occasional video editing.'
  );

  // Guided fields
  const [categorySlug, setCategorySlug] = useState('laptops');
  const [minBudget, setMinBudget] = useState('');
  const [maxBudget, setMaxBudget] = useState('60000');
  const [usageTags, setUsageTags] = useState<string[]>(['gaming', 'coding']);
  const [preferredBrandsText, setPreferredBrandsText] = useState('');
  const [priority, setPriority] = useState<'balanced' | 'gaming' | 'productivity' | 'portability' | 'value' | 'display'>('balanced');
  const [displayPref, setDisplayPref] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');

  // Results & post-result filters
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendationResponse | null>(initialResponse);

  const [filterBrand, setFilterBrand] = useState('all');
  const [filterMaxPrice, setFilterMaxPrice] = useState('');
  const [filterMinRam, setFilterMinRam] = useState('0');
  const [filterMinRating, setFilterMinRating] = useState('0');

  const runAdvisor = async (payload: { query?: string; guided?: Record<string, unknown> }) => {
    setLoading(true);
    setError(null);
    setFilterBrand('all');
    setFilterMaxPrice('');
    setFilterMinRam('0');
    setFilterMinRating('0');
    try {
      const data = await apiFetch<RecommendationResponse>('/api/recommendations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setResult(data);
    } catch (err: any) {
      const msg = err.message || 'Unable to generate recommendations.';
      setError(msg);
      onNotify('error', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      setMode('natural');
      setQuery(initialPrompt);
      runAdvisor({ query: initialPrompt });
      onClearInitialPrompt();
    }
  }, [initialPrompt]);

  useEffect(() => {
    if (initialResponse) {
      setResult(initialResponse);
    }
  }, [initialResponse]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'natural') {
      if (!query.trim()) {
        onNotify('error', 'Describe what device, budget, and usage you need.');
        return;
      }
      runAdvisor({ query: query.trim() });
    } else {
      const brands = preferredBrandsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      runAdvisor({
        guided: {
          categorySlug,
          minBudgetInr: minBudget ? Number(minBudget) : undefined,
          maxBudgetInr: maxBudget ? Number(maxBudget) : undefined,
          usageTags,
          preferredBrands: brands,
          performancePriority: priority,
          displayPreference: displayPref.trim() || undefined,
          additionalNotes: additionalNotes.trim() || undefined,
        },
      });
    }
  };

  const toggleUsage = (tag: string) => {
    setUsageTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const availableBrands = result
    ? Array.from(new Set(result.items.map((i) => i.product.brand)))
    : [];

  const filteredItems = (result?.items ?? []).filter((item) => {
    if (filterBrand !== 'all' && item.product.brand !== filterBrand) return false;
    if (filterMaxPrice && item.product.bestPrice && item.product.bestPrice.priceInr > Number(filterMaxPrice)) return false;
    if (Number(filterMinRam) > 0 && (item.product.specs.ramGb ?? 0) < Number(filterMinRam)) return false;
    if (Number(filterMinRating) > 0 && (item.product.verifiedRating ?? 0) < Number(filterMinRating)) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight">
          AI Tech Advisor
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          Explain your Indian budget (INR) and real-world workloads in plain English, or use the structured form.
          Recommendations are scored strictly against our PostgreSQL hardware catalog — never invented.
        </p>
      </div>

      {/* Dual-Mode Input Panel */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-[#131928]">
            <button
              type="button"
              onClick={() => setMode('natural')}
              className={cn(
                'px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap',
                mode === 'natural'
                  ? 'bg-white dark:bg-blue-600 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              )}
            >
              Natural-Language Query
            </button>
            <button
              type="button"
              onClick={() => setMode('guided')}
              className={cn(
                'px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap',
                mode === 'guided'
                  ? 'bg-white dark:bg-blue-600 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              )}
            >
              Guided Advisor Form
            </button>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Supports 15 hardware categories · Currency INR (₹)
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {mode === 'natural' ? (
            <div className="space-y-4">
              <div className="relative">
                <textarea
                  rows={3}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Describe your budget in ₹, device type, games/software you run, and brand preferences..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] p-4 text-sm sm:text-base text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => {
                        setQuery(qp);
                        runAdvisor({ query: qp });
                      }}
                      className="text-left text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111726] text-slate-600 dark:text-slate-300 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-300 transition-colors cursor-pointer"
                    >
                      {qp.length > 56 ? `${qp.slice(0, 56)}…` : qp}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  {loading ? 'Analyzing Catalog...' : 'Get Recommendations'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Device Category</span>
                  <select
                    value={categorySlug}
                    onChange={(e) => setCategorySlug(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2.5 text-sm text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Min Budget (₹, optional)</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={minBudget}
                    onChange={(e) => setMinBudget(e.target.value)}
                    placeholder="e.g. 20000"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2.5 text-sm font-mono tabular-nums text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Max Budget (₹)</span>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={maxBudget}
                    onChange={(e) => setMaxBudget(e.target.value)}
                    placeholder="e.g. 60000"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2.5 text-sm font-mono tabular-nums text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Performance Priority</span>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2.5 text-sm text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="balanced">Balanced All-Rounder</option>
                    <option value="gaming">Maximum Gaming FPS</option>
                    <option value="productivity">Coding &amp; Creator Productivity</option>
                    <option value="value">Best Value per Rupee</option>
                    <option value="portability">Battery &amp; Portability</option>
                    <option value="display">Color-Accurate / OLED Display</option>
                  </select>
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Intended Usage (optional)</span>
                <div className="flex flex-wrap gap-2">
                  {USAGE_OPTIONS.map((tag) => {
                    const active = usageTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleUsage(tag)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer capitalize',
                          active
                            ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        )}
                      >
                        {tag.replace('-', ' ')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Preferred Brands (comma separated)</span>
                  <input
                    type="text"
                    value={preferredBrandsText}
                    onChange={(e) => setPreferredBrandsText(e.target.value)}
                    placeholder="e.g. Lenovo, ASUS, AMD"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Display Preference (optional)</span>
                  <input
                    type="text"
                    value={displayPref}
                    onChange={(e) => setDisplayPref(e.target.value)}
                    placeholder="e.g. OLED, 100% sRGB, 144Hz"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Additional Requirements</span>
                  <input
                    type="text"
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="e.g. upgradeable RAM, Thunderbolt"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {loading ? 'Scoring Database...' : 'Run Structured Advisor'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 flex items-start gap-3 text-sm text-rose-700 dark:text-rose-200">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Recommendation request failed</div>
            <p className="mt-1 opacity-90">{error}</p>
          </div>
        </div>
      )}

      {/* Results Section */}
      {result && !loading && (
        <div className="space-y-8">
          {/* Structured Requirement Summary & Transparency Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-900 dark:text-white capitalize">
                  {result.extractedRequirements.categorySlug}
                </span>
                {result.extractedRequirements.maxBudgetInr && (
                  <>
                    <span className="mx-2">·</span>
                    <span>Budget up to {formatINR(result.extractedRequirements.maxBudgetInr)}</span>
                  </>
                )}
                <span className="mx-2">·</span>
                <span>Priority: {result.extractedRequirements.performancePriority}</span>
                <span className="mx-2">·</span>
                <span>{result.aiPowered ? 'AI-Extracted & Grounded' : 'Rule-Parsed & DB-Grounded'}</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Weights: Perf {Math.round(result.weightsUsed.performance * 100)}% / Usage{' '}
                {Math.round(result.weightsUsed.usage * 100)}% / Value {Math.round(result.weightsUsed.value * 100)}%
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">{result.summary}</p>

            {result.aiNote && (
              <div className="flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3.5 py-2.5">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{result.aiNote}</span>
              </div>
            )}

            {result.limitations.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                {result.limitations.map((lim, idx) => (
                  <div key={idx} className="text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{lim}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Post-result Filter Strip */}
          {!result.insufficientResults && (
            <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E]">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 mr-2">
                <SlidersHorizontal className="w-4 h-4" />
                Filter Results
              </div>
              <select
                value={filterBrand}
                onChange={(e) => setFilterBrand(e.target.value)}
                aria-label="Filter by brand"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="all">All Brands</option>
                {availableBrands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={filterMaxPrice}
                onChange={(e) => setFilterMaxPrice(e.target.value)}
                placeholder="Max ₹ Price"
                className="w-32 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-white"
              />
              <select
                value={filterMinRam}
                onChange={(e) => setFilterMinRam(e.target.value)}
                aria-label="Minimum RAM"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="0">Any RAM</option>
                <option value="8">8GB+ RAM</option>
                <option value="16">16GB+ RAM</option>
                <option value="24">24GB+ RAM</option>
              </select>
              <select
                value={filterMinRating}
                onChange={(e) => setFilterMinRating(e.target.value)}
                aria-label="Minimum Verified Rating"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="0">Any Rating</option>
                <option value="4.3">4.3+ Verified</option>
                <option value="4.5">4.5+ Verified</option>
              </select>
              <span className="ml-auto text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Showing {filteredItems.length} of {result.items.length}
              </span>
            </div>
          )}

          {/* Empty / Insufficient Results State */}
          {result.insufficientResults || filteredItems.length === 0 ? (
            <EmptyState
              title="No verified products match these exact constraints"
              description="TECHVERSE will not invent hardware models or prices when your constraints exclude all verified catalog entries. Try raising your INR budget ceiling or switching to Guided Form with broader filters."
              actionLabel="Reset Filters & Try Guided Mode"
              onAction={() => {
                setFilterBrand('all');
                setFilterMaxPrice('');
                setFilterMinRam('0');
                setFilterMinRating('0');
                setMode('guided');
              }}
            />
          ) : (
            <div className="space-y-6">
              {filteredItems.map((item) => {
                const { product } = item;
                const avail = formatAvailabilityLabel(product.bestPrice?.availability);
                const keySpecs = [
                  product.specs.cpu,
                  product.specs.gpu,
                  product.specs.vramGb ? `${product.specs.vramGb}GB ${product.specs.memoryType ?? 'VRAM'}` : null,
                  product.specs.ramGb ? `${product.specs.ramGb}GB ${product.specs.ramType ?? 'RAM'}` : null,
                  product.specs.storageGb ? `${product.specs.storageGb >= 1000 ? `${product.specs.storageGb / 1000}TB` : `${product.specs.storageGb}GB`} Storage` : null,
                  product.specs.displaySizeInches ? `${product.specs.displaySizeInches}" ${product.specs.refreshRateHz ?? ''}Hz ${product.specs.panelType ?? ''}` : null,
                  product.specs.socket ? `Socket ${product.specs.socket}` : null,
                  product.specs.cores ? `${product.specs.cores}C / ${product.specs.threads}T` : null,
                ].filter(Boolean);

                return (
                  <article
                    key={product.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D121E] overflow-hidden"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12">
                      {/* Left Visual */}
                      <div className="lg:col-span-4 bg-slate-100 dark:bg-[#131928] flex flex-col justify-between">
                        <div className="aspect-[4/3] lg:aspect-auto lg:flex-1 overflow-hidden">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            category={product.categorySlug}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
                          <span className="font-semibold text-blue-600 dark:text-cyan-400">{item.tierLabel}</span>
                          <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                            Match {item.matchScore}/100
                          </span>
                        </div>
                      </div>

                      {/* Right Content */}
                      <div className="lg:col-span-8 p-6 flex flex-col justify-between space-y-5">
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {product.brand} · <span className={avail.tone}>{avail.text}</span>
                                {product.bestPrice && (
                                  <>
                                    <span> · </span>
                                    <span>
                                      {product.bestPrice.verified ? 'Verified' : 'Unverified'}{' '}
                                      {formatDateShort(product.bestPrice.verifiedAt)}
                                    </span>
                                  </>
                                )}
                                {product.isDemoData && <span> · Demo Data</span>}
                              </div>
                              <h3 className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                {product.name}
                              </h3>
                            </div>
                            <div className="text-right">
                              <div className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                                {formatINR(product.bestPrice?.priceInr)}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {product.bestPrice?.retailerName}
                              </div>
                            </div>
                          </div>

                          {item.nearBudgetWarning && (
                            <div className="text-xs text-amber-600 dark:text-amber-300">
                              Budget notice: {item.nearBudgetWarning}
                            </div>
                          )}

                          {/* Key Specifications line */}
                          <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {keySpecs.slice(0, 5).join(' · ')}
                          </div>

                          {/* Why Recommended */}
                          <div className="pt-2">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Why it is recommended
                            </div>
                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                              {item.whyRecommended}
                            </p>
                          </div>

                          {/* Pros & Cons */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                            <div>
                              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Pros</div>
                              <ul className="mt-1 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                                {item.pros.slice(0, 3).map((pro, i) => (
                                  <li key={i}>+ {pro}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">Cons &amp; Trade-offs</div>
                              <ul className="mt-1 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                                {item.cons.slice(0, 2).map((con, i) => (
                                  <li key={i}>– {con}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          {/* Score Breakdown Strip */}
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                            <div>
                              <span className="text-slate-500 dark:text-slate-400">Performance</span>
                              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                {item.scoreBreakdown.performance}/100
                              </div>
                            </div>
                            <div>
                              <span className="text-slate-500 dark:text-slate-400">Usage Fit</span>
                              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                {item.scoreBreakdown.usage}/100
                              </div>
                            </div>
                            <div>
                              <span className="text-slate-500 dark:text-slate-400">INR Value</span>
                              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                {item.scoreBreakdown.value}/100
                              </div>
                            </div>
                            <div>
                              <span className="text-slate-500 dark:text-slate-400">Features</span>
                              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                {item.scoreBreakdown.features}/100
                              </div>
                            </div>
                            <div>
                              <span className="text-slate-500 dark:text-slate-400">Data Reliability</span>
                              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                {item.scoreBreakdown.reliability}/100
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                          <button
                            onClick={() => onSelectProduct(product)}
                            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                          >
                            Full Specs &amp; Benchmarks
                          </button>
                          <button
                            onClick={() => onToggleCompare(product)}
                            className={cn(
                              'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer',
                              compareIds.has(product.id)
                                ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300'
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            )}
                          >
                            <GitCompareArrows className="w-3.5 h-3.5" />
                            {compareIds.has(product.id) ? 'In Compare' : 'Compare'}
                          </button>
                          <button
                            onClick={() => onToggleFavourite(product.id)}
                            className={cn(
                              'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer',
                              favouriteIds.has(product.id)
                                ? 'border-rose-500/60 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            )}
                          >
                            <Heart className={cn('w-3.5 h-3.5', favouriteIds.has(product.id) && 'fill-current')} />
                            {favouriteIds.has(product.id) ? 'Saved' : 'Save'}
                          </button>
                          {product.bestPrice && isSafeHttpUrl(product.bestPrice.retailerUrl) && (
                            <a
                              href={product.bestPrice.retailerUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => onTrackRetailerClick(product.id, product.bestPrice!.retailerId)}
                              className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 transition-colors"
                            >
                              Buy at {product.bestPrice.retailerName}
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
