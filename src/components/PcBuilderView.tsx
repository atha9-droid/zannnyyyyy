import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { EnrichedProduct, PcBuildState, PcSlotKey } from '../shared/types';
import { apiFetch } from '../lib/api';
import { cn, formatINR, isSafeHttpUrl } from '../lib/utils';
import { ProductImage } from './ui/Primitives';
import { useAuth } from '../contexts/AuthContext';

const SLOT_CONFIG: Array<{ key: PcSlotKey; label: string; categorySlug: string; required: boolean }> = [
  { key: 'cpu', label: 'Processor (CPU)', categorySlug: 'cpus', required: true },
  { key: 'gpu', label: 'Graphics Card (GPU)', categorySlug: 'gpus', required: false },
  { key: 'motherboard', label: 'Motherboard', categorySlug: 'motherboards', required: true },
  { key: 'ram', label: 'Memory (RAM)', categorySlug: 'ram', required: true },
  { key: 'ssd', label: 'Primary SSD (NVMe)', categorySlug: 'ssds', required: true },
  { key: 'hdd', label: 'Secondary HDD (Optional)', categorySlug: 'hdds', required: false },
  { key: 'psu', label: 'Power Supply (PSU)', categorySlug: 'psus', required: true },
  { key: 'cabinet', label: 'PC Cabinet', categorySlug: 'cabinets', required: true },
  { key: 'cooler', label: 'CPU Cooler', categorySlug: 'coolers', required: false },
];

export function PcBuilderView({
  products,
  initialPreset,
  loadedBuild,
  onClearPreset,
  onSelectProduct,
  onTrackRetailerClick,
  onNotify,
}: {
  products: EnrichedProduct[];
  initialPreset: {
    budgetInr: number;
    usage: 'gaming' | 'workstation' | 'streaming' | 'balanced';
    resolution: '1080p' | '1440p' | '4k';
  } | null;
  loadedBuild: PcBuildState | null;
  onClearPreset: () => void;
  onSelectProduct: (product: EnrichedProduct) => void;
  onTrackRetailerClick: (productId: string, retailerId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { profile, signInWithGoogle } = useAuth();
  const [budgetInr, setBudgetInr] = useState(initialPreset?.budgetInr ?? 70000);
  const [primaryUsage, setPrimaryUsage] = useState<'gaming' | 'workstation' | 'streaming' | 'balanced'>(
    initialPreset?.usage ?? 'gaming'
  );
  const [targetResolution, setTargetResolution] = useState<'1080p' | '1440p' | '4k'>(
    initialPreset?.resolution ?? '1080p'
  );
  const [cpuBrand, setCpuBrand] = useState<'any' | 'AMD' | 'Intel'>('any');
  const [gpuBrand, setGpuBrand] = useState<'any' | 'NVIDIA' | 'AMD'>('any');
  const [buildName, setBuildName] = useState('Custom Gaming PC Build');

  const [build, setBuild] = useState<PcBuildState | null>(loadedBuild);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [swapSlot, setSwapSlot] = useState<PcSlotKey | null>(null);

  const generateBuild = async (params?: {
    budgetInr: number;
    primaryUsage: 'gaming' | 'workstation' | 'streaming' | 'balanced';
    targetResolution: '1080p' | '1440p' | '4k';
    cpuBrand: 'any' | 'AMD' | 'Intel';
    gpuBrand: 'any' | 'NVIDIA' | 'AMD';
  }) => {
    setLoading(true);
    const body = params ?? { budgetInr, primaryUsage, targetResolution, cpuBrand, gpuBrand };
    try {
      const data = await apiFetch<PcBuildState>('/api/pc-builder/generate', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setBuild(data);
      setBuildName(data.name);
    } catch (err: any) {
      onNotify('error', err.message || 'Could not generate PC configuration.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPreset) {
      setBudgetInr(initialPreset.budgetInr);
      setPrimaryUsage(initialPreset.usage);
      setTargetResolution(initialPreset.resolution);
      generateBuild({
        budgetInr: initialPreset.budgetInr,
        primaryUsage: initialPreset.usage,
        targetResolution: initialPreset.resolution,
        cpuBrand: 'any',
        gpuBrand: 'any',
      });
      onClearPreset();
    } else if (loadedBuild) {
      setBuild(loadedBuild);
      setBudgetInr(loadedBuild.budgetInr);
      setBuildName(loadedBuild.name);
    } else if (!build) {
      generateBuild();
    }
  }, [initialPreset, loadedBuild]);

  const revalidateWithSlots = async (nextSlotsMap: Record<string, string | null>, nextBudget = budgetInr) => {
    try {
      const data = await apiFetch<{ slots: PcBuildState['slots']; validation: PcBuildState['validation'] }>(
        '/api/pc-builder/validate',
        {
          method: 'POST',
          body: JSON.stringify({ budgetInr: nextBudget, slots: nextSlotsMap }),
        }
      );
      setBuild((prev) => ({
        name: prev?.name || buildName,
        budgetInr: nextBudget,
        primaryUsage,
        targetResolution,
        slots: data.slots,
        validation: data.validation,
      }));
    } catch (err: any) {
      onNotify('error', err.message || 'Validation failed.');
    }
  };

  const handleReplaceComponent = async (slot: PcSlotKey, productId: string | null) => {
    const slotIds: Record<string, string | null> = {};
    for (const cfg of SLOT_CONFIG) {
      slotIds[cfg.key] = build?.slots?.[cfg.key]?.id ?? null;
    }
    slotIds[slot] = productId;
    setSwapSlot(null);
    await revalidateWithSlots(slotIds);
  };

  const handleSaveBuild = async () => {
    if (!build) return;
    if (!profile) {
      try {
        await signInWithGoogle();
      } catch {
        return;
      }
    }
    setSaving(true);
    try {
      const slotIds: Record<string, string | null> = {};
      for (const cfg of SLOT_CONFIG) {
        slotIds[cfg.key] = build.slots[cfg.key]?.id ?? null;
      }
      await apiFetch('/api/user/saved-builds', {
        method: 'POST',
        body: JSON.stringify({
          name: buildName.trim() || build.name,
          budgetInr,
          primaryUsage,
          targetResolution,
          slots: slotIds,
        }),
      });
      onNotify('success', 'PC build saved to your User Dashboard.');
    } catch (err: any) {
      onNotify('error', err.message || 'Sign in to save builds.');
    } finally {
      setSaving(false);
    }
  };

  const swapConfig = swapSlot ? SLOT_CONFIG.find((c) => c.key === swapSlot) : null;
  const swapCandidates = swapConfig
    ? products
        .filter((p) => p.categorySlug === swapConfig.categorySlug)
        .sort((a, b) => (a.bestPrice?.priceInr ?? 0) - (b.bestPrice?.priceInr ?? 0))
    : [];

  const statusMeta = (status?: string) => {
    if (status === 'incompatible')
      return {
        label: 'Confirmed Incompatibility',
        tone: 'text-rose-600 dark:text-rose-400',
        border: 'border-rose-500/40 bg-rose-500/10',
        Icon: ShieldAlert,
      };
    if (status === 'warning')
      return {
        label: 'Potential Issue / Check Notes',
        tone: 'text-amber-600 dark:text-amber-400',
        border: 'border-amber-500/40 bg-amber-500/10',
        Icon: AlertTriangle,
      };
    if (status === 'unknown')
      return {
        label: 'Unknown Clearance Data',
        tone: 'text-slate-600 dark:text-slate-300',
        border: 'border-slate-500/40 bg-slate-500/10',
        Icon: HelpCircle,
      };
    return {
      label: 'All Verified Checks Passed',
      tone: 'text-emerald-600 dark:text-emerald-400',
      border: 'border-emerald-500/40 bg-emerald-500/10',
      Icon: CheckCircle2,
    };
  };

  const currentStatus = statusMeta(build?.validation.overallStatus);
  const StatusIcon = currentStatus.Icon;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight">
            Interactive PC Builder
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Generate a balanced Indian INR configuration, then swap any individual component freely with live socket,
            DDR, clearance, wattage, and BIOS validation.
          </p>
        </div>
        <button
          onClick={handleSaveBuild}
          disabled={saving || !build}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Bookmark className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Build'}
        </button>
      </div>

      {/* Auto-Generator Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Total Budget (₹ INR)</span>
            <input
              type="number"
              min={25000}
              max={500000}
              step={5000}
              value={budgetInr}
              onChange={(e) => setBudgetInr(Number(e.target.value) || 70000)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm font-mono tabular-nums text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Primary Usage</span>
            <select
              value={primaryUsage}
              onChange={(e) => setPrimaryUsage(e.target.value as any)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white"
            >
              <option value="gaming">Gaming</option>
              <option value="workstation">Workstation / Editing</option>
              <option value="streaming">Gaming + Streaming</option>
              <option value="balanced">Balanced All-Purpose</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Target Resolution</span>
            <select
              value={targetResolution}
              onChange={(e) => setTargetResolution(e.target.value as any)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white"
            >
              <option value="1080p">1080p Full HD</option>
              <option value="1440p">1440p QHD</option>
              <option value="4k">4K UHD</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">CPU Brand</span>
            <select
              value={cpuBrand}
              onChange={(e) => setCpuBrand(e.target.value as any)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white"
            >
              <option value="any">Any (Best Fit)</option>
              <option value="AMD">AMD Ryzen</option>
              <option value="Intel">Intel Core</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">GPU Brand</span>
            <select
              value={gpuBrand}
              onChange={(e) => setGpuBrand(e.target.value as any)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white"
            >
              <option value="any">Any (Best Fit)</option>
              <option value="NVIDIA">NVIDIA GeForce</option>
              <option value="AMD">AMD Radeon</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => generateBuild()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            {loading ? 'Building...' : 'Generate PC'}
          </button>
        </div>
      </div>

      {build && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 8 columns: 9-Slot Component Workbench */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between gap-4 pb-2">
              <input
                type="text"
                value={buildName}
                onChange={(e) => setBuildName(e.target.value)}
                aria-label="Build Name"
                className="text-lg font-display font-bold bg-transparent text-slate-950 dark:text-white border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-blue-500 focus:outline-none py-0.5 w-full max-w-md"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Swap any part individually
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] divide-y divide-slate-200 dark:divide-slate-800/80 overflow-hidden">
              {SLOT_CONFIG.map((cfg) => {
                const part = build.slots[cfg.key] ?? null;
                return (
                  <div key={cfg.key} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="sm:w-40 shrink-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{cfg.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {cfg.required ? 'Required' : 'Optional'}
                      </div>
                    </div>

                    {part ? (
                      <>
                        <div
                          onClick={() => onSelectProduct(part)}
                          className="flex items-center gap-3.5 flex-1 min-w-0 cursor-pointer group"
                        >
                          <ProductImage
                            src={part.imageUrl}
                            alt={part.name}
                            category={part.categorySlug}
                            className="w-14 h-14 rounded-lg shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                              {part.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {part.brand}
                              {part.specs.socket ? ` · Socket ${part.specs.socket}` : ''}
                              {part.specs.ramType ? ` · ${part.specs.ramType}` : ''}
                              {part.specs.vramGb ? ` · ${part.specs.vramGb}GB VRAM · ${part.specs.cardLengthMm ?? '?'}mm` : ''}
                              {part.specs.wattage ? ` · ${part.specs.wattage}W ${part.specs.efficiencyRating}` : ''}
                              {part.specs.maxGpuLengthMm ? ` · Max GPU ${part.specs.maxGpuLengthMm}mm` : ''}
                              {part.specs.coolerHeightMm ? ` · ${part.specs.coolerHeightMm}mm height` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-sm font-mono tabular-nums font-bold text-slate-950 dark:text-white">
                              {formatINR(part.bestPrice?.priceInr)}
                            </div>
                            {part.bestPrice && isSafeHttpUrl(part.bestPrice.retailerUrl) && (
                              <a
                                href={part.bestPrice.retailerUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => onTrackRetailerClick(part.id, part.bestPrice!.retailerId)}
                                className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                              >
                                {part.bestPrice.retailerName}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSwapSlot(cfg.key)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          >
                            Replace
                          </button>
                          {!cfg.required && (
                            <button
                              type="button"
                              onClick={() => handleReplaceComponent(cfg.key, null)}
                              aria-label={`Remove ${cfg.label}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex items-center justify-between gap-4">
                        <span className="text-xs text-slate-500 dark:text-slate-400">No component selected</span>
                        <button
                          type="button"
                          onClick={() => setSwapSlot(cfg.key)}
                          className="px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-blue-600 dark:text-blue-400 hover:border-blue-500 cursor-pointer"
                        >
                          + Select {cfg.label}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 4 columns: Live Summary, Wattage & 9-Rule Compatibility Diagnostics */}
          <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-20">
            {/* Cost & Power Panel */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-5">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Estimated Total Cost</div>
                <div className="mt-1 text-3xl font-display font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                  {formatINR(build.validation.totalPriceInr)}
                </div>
                <div
                  className={cn(
                    'mt-1 text-xs font-mono tabular-nums font-medium',
                    build.validation.remainingBudgetInr >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  )}
                >
                  {build.validation.remainingBudgetInr >= 0
                    ? `${formatINR(build.validation.remainingBudgetInr)} under your ₹${budgetInr.toLocaleString('en-IN')} budget`
                    : `${formatINR(Math.abs(build.validation.remainingBudgetInr))} over your ₹${budgetInr.toLocaleString('en-IN')} budget`}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-cyan-500" />
                    Estimated Peak Load
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {build.validation.estimatedWattage}W
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Recommended PSU Minimum</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {build.validation.recommendedPsuWatts}W
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Target Tier</span>
                  <span className="font-medium text-slate-900 dark:text-white text-right">
                    {build.validation.estimatedGamingTier}
                  </span>
                </div>
              </div>
            </div>

            {/* Compatibility Status Panel */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-4">
              <div className={cn('rounded-xl border p-3.5 flex items-center gap-3', currentStatus.border)}>
                <StatusIcon className={cn('w-5 h-5 shrink-0', currentStatus.tone)} />
                <div>
                  <div className={cn('text-sm font-semibold', currentStatus.tone)}>{currentStatus.label}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {build.validation.issues.length === 0
                      ? 'Socket, DDR memory, GPU length, cooler height, form factor & PSU headroom verified.'
                      : `${build.validation.issues.length} item${build.validation.issues.length > 1 ? 's' : ''} flagged by compatibility engine.`}
                  </div>
                </div>
              </div>

              {build.validation.issues.length > 0 && (
                <div className="space-y-3">
                  {build.validation.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111726] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">{issue.ruleName}</span>
                        <span
                          className={cn(
                            'font-medium capitalize',
                            issue.severity === 'incompatible'
                              ? 'text-rose-600 dark:text-rose-400'
                              : issue.severity === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500'
                          )}
                        >
                          {issue.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{issue.message}</p>
                      {issue.suggestion && (
                        <p className="text-xs text-blue-600 dark:text-cyan-400 leading-snug">
                          Fix: {issue.suggestion}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Tip: Try replacing the Motherboard or Cabinet with a mismatched model to test real-time socket, DDR, or
                millimetre clearance detection.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Component Swap Modal */}
      {swapSlot && swapConfig && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setSwapSlot(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-blue-500" />
                <h3 className="text-base font-bold text-slate-950 dark:text-white">
                  Choose Replacement {swapConfig.label}
                </h3>
              </div>
              <button
                onClick={() => setSwapSlot(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 divide-y divide-slate-200 dark:divide-slate-800">
              {swapCandidates.map((cand) => {
                const isSelected = build?.slots?.[swapSlot]?.id === cand.id;
                return (
                  <div key={cand.id} className="py-3.5 px-2 flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-950 dark:text-white">{cand.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {cand.brand}
                        {cand.specs.socket ? ` · ${cand.specs.socket}` : ''}
                        {cand.specs.ramType ? ` · ${cand.specs.ramType}` : ''}
                        {cand.specs.cardLengthMm ? ` · ${cand.specs.cardLengthMm}mm length` : ''}
                        {cand.specs.maxGpuLengthMm ? ` · Max GPU ${cand.specs.maxGpuLengthMm}mm` : ''}
                        {cand.specs.formFactor ? ` · ${cand.specs.formFactor}` : ''}
                        {cand.specs.wattage ? ` · ${cand.specs.wattage}W` : ''}
                        {cand.specs.coolerHeightMm ? ` · ${cand.specs.coolerHeightMm}mm height` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-mono tabular-nums font-bold text-slate-950 dark:text-white">
                        {formatINR(cand.bestPrice?.priceInr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleReplaceComponent(swapSlot, cand.id)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                          isSelected
                            ? 'bg-emerald-600/20 text-emerald-500 border border-emerald-500/40'
                            : 'bg-blue-600 text-white hover:bg-blue-500'
                        )}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
