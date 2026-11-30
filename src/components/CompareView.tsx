import React, { useEffect, useState } from 'react';
import { Check, Info, Plus, X } from 'lucide-react';
import type { EnrichedProduct } from '../shared/types';
import { apiFetch } from '../lib/api';
import { cn, formatINR } from '../lib/utils';
import { EmptyState, ProductImage } from './ui/Primitives';

interface CompareApiResult {
  products: EnrichedProduct[];
  categorySlug: string;
  specRows: Array<{
    key: string;
    label: string;
    values: Array<{ productId: string; display: string; isWinner: boolean }>;
  }>;
  contextualConclusions: Array<{
    persona: string;
    recommendedProductId: string;
    recommendedProductName: string;
    reason: string;
  }>;
  disclaimer: string;
}

const COMPARE_CATEGORIES = [
  { slug: 'laptops', label: 'Laptops' },
  { slug: 'smartphones', label: 'Smartphones' },
  { slug: 'gpus', label: 'Graphics Cards' },
  { slug: 'cpus', label: 'Processors' },
  { slug: 'monitors', label: 'Monitors' },
  { slug: 'tablets', label: 'Tablets' },
];

export function CompareView({
  products,
  compareList,
  onSetCompareList,
  onNotify,
}: {
  products: EnrichedProduct[];
  compareList: EnrichedProduct[];
  onSetCompareList: (next: EnrichedProduct[]) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [categorySlug, setCategorySlug] = useState<string>(compareList[0]?.categorySlug ?? 'laptops');
  const [usageFocus, setUsageFocus] = useState<'balanced' | 'gaming' | 'productivity' | 'portability' | 'value'>('balanced');
  const [result, setResult] = useState<CompareApiResult | null>(null);
  const [loading, setLoading] = useState(false);

  const categoryProducts = products.filter((p) => p.categorySlug === categorySlug);

  // Auto-seed 2 items from the active category if user opens Compare with <2 matching items
  useEffect(() => {
    const matching = compareList.filter((p) => p.categorySlug === categorySlug);
    if (matching.length < 2 && categoryProducts.length >= 2) {
      onSetCompareList(categoryProducts.slice(0, 2));
    }
  }, [categorySlug, products.length]);

  const activeItems = compareList.filter((p) => p.categorySlug === categorySlug).slice(0, 4);

  useEffect(() => {
    if (activeItems.length < 2) {
      setResult(null);
      return;
    }
    let mounted = true;
    const run = async () => {
      setLoading(true);
      try {
        const res = await apiFetch<CompareApiResult>('/api/compare', {
          method: 'POST',
          body: JSON.stringify({
            productIds: activeItems.map((p) => p.id),
            usageFocus,
          }),
        });
        if (mounted) setResult(res);
      } catch (err: any) {
        if (mounted) onNotify('error', err.message || 'Unable to compare products.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [activeItems.map((i) => i.id).join(','), usageFocus]);

  const handleToggleItem = (product: EnrichedProduct) => {
    const exists = activeItems.some((p) => p.id === product.id);
    if (exists) {
      onSetCompareList(activeItems.filter((p) => p.id !== product.id));
    } else {
      if (activeItems.length >= 4) {
        onNotify('info', 'You can compare up to 4 products side by side.');
        return;
      }
      onSetCompareList([...activeItems, product]);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight">
            Product Comparison
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Select 2 to 4 products in the same category to inspect verified specification deltas, benchmark indices,
            and usage-specific conclusions.
          </p>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">Priority Context</span>
          <select
            value={usageFocus}
            onChange={(e) => setUsageFocus(e.target.value as any)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D121E] px-3 py-2 text-xs text-slate-950 dark:text-white"
          >
            <option value="balanced">Balanced Overview</option>
            <option value="gaming">Gaming Focus</option>
            <option value="productivity">Creator &amp; Productivity</option>
            <option value="value">Value per Rupee (INR)</option>
          </select>
        </label>
      </div>

      {/* Category Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {COMPARE_CATEGORIES.map((c) => (
          <button
            key={c.slug}
            type="button"
            onClick={() => setCategorySlug(c.slug)}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
              categorySlug === c.slug
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-[#0D121E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500/60'
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Product Selector Chips */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Select 2–4 {COMPARE_CATEGORIES.find((c) => c.slug === categorySlug)?.label} ({activeItems.length}/4 selected)
        </div>
        <div className="flex flex-wrap gap-2">
          {categoryProducts.map((p) => {
            const selected = activeItems.some((item) => item.id === p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleToggleItem(p)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer',
                  selected
                    ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-300 font-medium'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                )}
              >
                {selected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{p.name.length > 40 ? `${p.name.slice(0, 40)}…` : p.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeItems.length < 2 ? (
        <EmptyState
          title="Select at least 2 products"
          description="Pick 2 to 4 products from the selector above to generate a side-by-side specification and benchmark comparison."
        />
      ) : loading && !result ? (
        <div className="h-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] animate-pulse" />
      ) : (
        result && (
          <div className="space-y-8">
            {/* Side-by-Side Table */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="p-5 w-48 text-xs font-semibold text-slate-500 dark:text-slate-400 align-bottom">
                      Specification
                    </th>
                    {result.products.map((p) => (
                      <th key={p.id} className="p-5 align-top">
                        <div className="space-y-3">
                          <div className="relative aspect-[4/3] w-full max-w-[200px] rounded-lg overflow-hidden bg-slate-100 dark:bg-[#131928]">
                            <ProductImage src={p.imageUrl} alt={p.name} category={p.categorySlug} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => handleToggleItem(p)}
                              aria-label={`Remove ${p.name}`}
                              className="absolute top-2 right-2 p-1 rounded-md bg-black/70 text-white hover:bg-black cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div>
                            <div className="text-xs font-normal text-slate-500 dark:text-slate-400">{p.brand}</div>
                            <div className="text-sm font-bold text-slate-950 dark:text-white leading-snug mt-0.5">
                              {p.name}
                            </div>
                            <div className="text-base font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400 mt-1">
                              {formatINR(p.bestPrice?.priceInr)}
                            </div>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {result.specRows.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                        {row.label}
                      </td>
                      {row.values.map((val) => (
                        <td
                          key={val.productId}
                          className={cn(
                            'px-5 py-3.5 font-mono tabular-nums text-xs sm:text-sm',
                            val.isWinner
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : 'text-slate-800 dark:text-slate-200'
                          )}
                        >
                          {val.display}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Contextual Conclusions */}
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <span>{result.disclaimer}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {result.contextualConclusions.map((c) => (
                  <div
                    key={c.persona}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-5 space-y-2"
                  >
                    <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">{c.persona}</div>
                    <div className="text-sm font-bold text-slate-950 dark:text-white">{c.recommendedProductName}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{c.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
