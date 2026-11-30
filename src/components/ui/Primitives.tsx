import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  GitCompareArrows,
  Heart,
  Monitor,
  Smartphone,
  Laptop,
  X,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type { EnrichedProduct } from '../../shared/types';
import { cn, formatDateShort, formatINR, isSafeHttpUrl } from '../../lib/utils';

export function ProductImage({
  src,
  alt,
  category,
  className,
}: {
  src?: string;
  alt: string;
  category?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const Icon =
      category === 'smartphones'
        ? Smartphone
        : category === 'monitors'
        ? Monitor
        : category === 'laptops'
        ? Laptop
        : Cpu;
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center bg-slate-200 dark:bg-[#101624] text-slate-500 dark:text-slate-400',
          className
        )}
      >
        <Icon className="w-8 h-8 mb-2 opacity-60" />
        <span className="text-xs px-3 text-center line-clamp-2 opacity-75">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0F1420] overflow-hidden animate-pulse">
      <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-800/70" />
      <div className="p-5 space-y-3">
        <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-5 w-4/5 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-4 w-1/2 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-9 w-full bg-slate-200 dark:bg-slate-800 rounded-lg mt-4" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131F] p-10 text-center max-w-xl mx-auto">
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-5 px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cn(
            'flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg backdrop-blur-md',
            t.type === 'success' && 'bg-slate-900/95 border-emerald-500/40 text-slate-100',
            t.type === 'error' && 'bg-slate-900/95 border-rose-500/40 text-slate-100',
            t.type === 'info' && 'bg-slate-900/95 border-blue-500/40 text-slate-100'
          )}
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
          {t.type === 'error' && <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function formatAvailabilityLabel(status?: string): { text: string; tone: string } {
  switch (status) {
    case 'in_stock':
      return { text: 'In Stock', tone: 'text-emerald-600 dark:text-emerald-400' };
    case 'limited_stock':
      return { text: 'Limited Stock', tone: 'text-amber-600 dark:text-amber-400' };
    case 'out_of_stock':
      return { text: 'Out of Stock', tone: 'text-rose-600 dark:text-rose-400' };
    default:
      return { text: 'Check Retailer', tone: 'text-slate-500 dark:text-slate-400' };
  }
}

export function ProductDetailModal({
  product,
  isFavourited,
  isCompared,
  onClose,
  onToggleFavourite,
  onToggleCompare,
  onTrackRetailerClick,
}: {
  product: EnrichedProduct | null;
  isFavourited: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleFavourite: (id: string) => void;
  onToggleCompare: (product: EnrichedProduct) => void;
  onTrackRetailerClick: (productId: string, retailerId: string) => void;
}) {
  if (!product) return null;
  const avail = formatAvailabilityLabel(product.bestPrice?.availability);

  const specEntries = Object.entries(product.specs).filter(([, v]) => v != null && v !== '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{product.categorySlug}</span>
            {product.isDemoData && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-600 dark:text-amber-400">Demo Seed Listing</span>
              </>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close product details"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            <div className="md:col-span-5 rounded-xl overflow-hidden bg-slate-100 dark:bg-[#131928]">
              <ProductImage
                src={product.imageUrl}
                alt={product.name}
                category={product.categorySlug}
                className="w-full h-full min-h-[220px]"
              />
            </div>

            <div className="md:col-span-7 flex flex-col justify-between space-y-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {product.name}
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {product.shortSummary}
                </p>

                <div className="mt-4 flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatINR(product.bestPrice?.priceInr)}
                  </span>
                  {product.bestPrice?.mrpInr && product.bestPrice.mrpInr > product.bestPrice.priceInr && (
                    <span className="text-sm font-mono tabular-nums text-slate-400 line-through">
                      {formatINR(product.bestPrice.mrpInr)}
                    </span>
                  )}
                  <span className={cn('text-xs font-medium', avail.tone)}>{avail.text}</span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {product.bestPrice?.verified ? 'Verified price' : 'Unverified price'} at{' '}
                    {product.bestPrice?.retailerName ?? 'Retailer'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Checked {formatDateShort(product.bestPrice?.verifiedAt)}</span>
                  {product.verifiedRating != null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {product.verifiedRating.toFixed(1)}/5 ({product.ratingCount})
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                {product.bestPrice && isSafeHttpUrl(product.bestPrice.retailerUrl) && (
                  <a
                    href={product.bestPrice.retailerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onTrackRetailerClick(product.id, product.bestPrice!.retailerId)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
                  >
                    Buy at {product.bestPrice.retailerName}
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  onClick={() => onToggleCompare(product)}
                  className={cn(
                    'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    isCompared
                      ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  )}
                >
                  <GitCompareArrows className="w-4 h-4" />
                  {isCompared ? 'In Compare' : 'Compare'}
                </button>
                <button
                  onClick={() => onToggleFavourite(product.id)}
                  className={cn(
                    'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    isFavourited
                      ? 'border-rose-500/60 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  )}
                >
                  <Heart className={cn('w-4 h-4', isFavourited && 'fill-current')} />
                  {isFavourited ? 'Saved' : 'Save'}
                </button>
              </div>
            </div>
          </div>

          {product.benchmark && (
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Benchmark Indices</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">{product.benchmark.sourceLabel}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Gaming Index</div>
                  <div className="mt-1 text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {product.benchmark.gamingIndex}/100
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Productivity Index</div>
                  <div className="mt-1 text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {product.benchmark.productivityIndex}/100
                  </div>
                </div>
                {product.benchmark.displayIndex != null && (
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Display Quality</div>
                    <div className="mt-1 text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {product.benchmark.displayIndex}/100
                    </div>
                  </div>
                )}
                {product.benchmark.batteryIndex != null && (
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Battery Endurance</div>
                    <div className="mt-1 text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {product.benchmark.batteryIndex}/100
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 mb-2">Strengths</h3>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {product.pros.map((pro, i) => (
                  <li key={i} className="leading-snug">
                    + {pro}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-400 mb-2">Trade-offs</h3>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {product.cons.map((con, i) => (
                  <li key={i} className="leading-snug">
                    – {con}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {specEntries.length > 0 && (
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Technical Specifications</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm">
                {specEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex justify-between gap-4 py-1.5 border-b border-slate-100 dark:border-slate-800/70"
                  >
                    <span className="text-slate-500 dark:text-slate-400 capitalize">
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 text-right">
                      {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : Array.isArray(value) ? value.join(', ') : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {product.allPrices.length > 0 && (
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Indian Retailer Listings</h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {product.allPrices.map((listing) => (
                  <div key={listing.retailerId} className="flex items-center justify-between py-3 gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-white">{listing.retailerName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {listing.verified ? 'Verified' : 'Unverified'} · {formatDateShort(listing.verifiedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatINR(listing.priceInr)}
                      </span>
                      {isSafeHttpUrl(listing.url) && (
                        <a
                          href={listing.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onTrackRetailerClick(product.id, listing.retailerId)}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                        >
                          Visit Store
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
