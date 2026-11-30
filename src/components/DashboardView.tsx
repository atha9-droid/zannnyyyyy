import React, { useEffect, useState } from 'react';
import { LogOut, ShieldCheck, Trash2, Wrench } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import { cn, formatDateShort, formatINR } from '../lib/utils';
import type { EnrichedProduct, PcBuildState, RecommendationResponse } from '../shared/types';
import { EmptyState, ProductImage } from './ui/Primitives';

interface DashboardData {
  favourites: EnrichedProduct[];
  savedBuilds: Array<{
    id: string;
    name: string;
    budgetInr: number;
    primaryUsage: 'gaming' | 'workstation' | 'streaming' | 'balanced';
    targetResolution: '1080p' | '1440p' | '4k';
    totalPriceInr: number;
    estimatedWattage: number;
    overallStatus: string;
    createdAt: string;
    slots: PcBuildState['slots'];
  }>;
  savedRecommendations: RecommendationResponse[];
  comparisonHistory: Array<{
    id: string;
    usageFocus: string;
    createdAt: string;
    products: EnrichedProduct[];
  }>;
}

export function DashboardView({
  onSelectProduct,
  onToggleFavourite,
  onLoadBuildInBuilder,
  onOpenRecommendation,
  onOpenAdmin,
  onNotify,
}: {
  onSelectProduct: (p: EnrichedProduct) => void;
  onToggleFavourite: (id: string) => void;
  onLoadBuildInBuilder: (build: PcBuildState) => void;
  onOpenRecommendation: (rec: RecommendationResponse) => void;
  onOpenAdmin: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { profile, loading: authLoading, authError, signInWithGoogle, signOut, refreshProfile } = useAuth();
  const [tab, setTab] = useState<'builds' | 'favourites' | 'recommendations' | 'comparisons' | 'preferences'>('builds');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);

  // Preferences form
  const [prefName, setPrefName] = useState('');
  const [prefBudget, setPrefBudget] = useState(70000);
  const [prefUsage, setPrefUsage] = useState('gaming');
  const [prefBrands, setPrefBrands] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<DashboardData>('/api/user/dashboard');
      setData(res);
    } catch (err: any) {
      onNotify('error', err.message || 'Unable to load dashboard records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile) {
      setPrefName(profile.name);
      setPrefBudget(profile.preferences.defaultBudgetInr);
      setPrefUsage(profile.preferences.primaryUsage);
      setPrefBrands(profile.preferences.preferredBrands.join(', '));
      fetchDashboard();
    } else {
      setData(null);
    }
  }, [profile?.id]);

  const handleDeleteBuild = async (id: string) => {
    try {
      await apiFetch(`/api/user/saved-builds/${id}`, { method: 'DELETE' });
      onNotify('success', 'Saved PC build removed.');
      fetchDashboard();
    } catch (err: any) {
      onNotify('error', err.message || 'Could not delete build.');
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await apiFetch('/api/user/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          name: prefName.trim(),
          defaultBudgetInr: Number(prefBudget) || 70000,
          primaryUsage: prefUsage,
          preferredBrands: prefBrands
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      await refreshProfile();
      onNotify('success', 'Account profile & preferences saved.');
    } catch (err: any) {
      onNotify('error', err.message || 'Failed to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="h-48 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] animate-pulse" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-8 space-y-6 text-center">
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white">
              Sign in to TECHVERSE
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Save custom PC builds, track favourite Indian hardware listings, and preserve your AI Tech Advisor
              history across sessions with secure Google Sign-In.
            </p>
          </div>

          {authError && (
            <div className="text-xs text-rose-600 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-4 py-2.5">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={async () => {
              try {
                await signInWithGoogle();
                onNotify('success', 'Signed in with Google.');
              } catch {
                // error displayed inline
              }
            }}
            className="w-full py-3 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors cursor-pointer"
          >
            Continue with Google
          </button>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Visitors can still use AI Tech Advisor, PC Builder, Product Comparison, and all 10 Hardware Tools without
            signing in.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-950 dark:text-white">{profile.name}</h1>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {profile.email} · {profile.role === 'admin' ? 'Administrator Account' : 'Member Account'} · Joined{' '}
            {formatDateShort(profile.createdAt)}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {profile.role === 'admin' && (
            <button
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 text-white text-xs font-semibold hover:bg-cyan-500 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Dashboard
            </button>
          )}
          <button
            onClick={async () => {
              await signOut();
              onNotify('info', 'Signed out.');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'builds' as const, label: `Saved PC Builds (${data?.savedBuilds.length ?? 0})` },
          { id: 'favourites' as const, label: `Favourites (${data?.favourites.length ?? 0})` },
          { id: 'recommendations' as const, label: `AI Recommendations (${data?.savedRecommendations.length ?? 0})` },
          { id: 'comparisons' as const, label: `Comparisons (${data?.comparisonHistory.length ?? 0})` },
          { id: 'preferences' as const, label: 'Profile & Preferences' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
              tab === t.id
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-[#0D121E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500/60'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="h-48 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] animate-pulse" />
      ) : (
        <>
          {tab === 'builds' &&
            (data && data.savedBuilds.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {data.savedBuilds.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-950 dark:text-white">{b.name}</h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {b.targetResolution.toUpperCase()} · {b.primaryUsage} · {b.estimatedWattage}W ·{' '}
                          {formatDateShort(b.createdAt)}
                        </div>
                      </div>
                      <span className="text-base font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400">
                        {formatINR(b.totalPriceInr)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      {Object.entries(b.slots)
                        .filter(([, p]) => Boolean(p))
                        .slice(0, 5)
                        .map(([slot, p]) => (
                          <div key={slot} className="truncate">
                            <span className="uppercase text-slate-400">{slot}:</span> {p!.name}
                          </div>
                        ))}
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                      <button
                        onClick={() =>
                          onLoadBuildInBuilder({
                            id: b.id,
                            name: b.name,
                            budgetInr: b.budgetInr,
                            primaryUsage: b.primaryUsage,
                            targetResolution: b.targetResolution,
                            slots: b.slots,
                            validation: {
                              overallStatus: b.overallStatus as any,
                              totalPriceInr: b.totalPriceInr,
                              remainingBudgetInr: b.budgetInr - b.totalPriceInr,
                              estimatedWattage: b.estimatedWattage,
                              recommendedPsuWatts: Math.ceil((b.estimatedWattage * 1.38) / 50) * 50,
                              issues: [],
                              estimatedGamingTier: b.targetResolution.toUpperCase(),
                            },
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        Open in PC Builder
                      </button>
                      <button
                        onClick={() => handleDeleteBuild(b.id)}
                        className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No saved PC builds yet"
                description="Generate and customize a configuration in the PC Builder, then click Save Build to persist it to your account."
              />
            ))}

          {tab === 'favourites' &&
            (data && data.favourites.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.favourites.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] overflow-hidden"
                  >
                    <button onClick={() => onSelectProduct(p)} className="aspect-[4/3] w-full overflow-hidden cursor-pointer">
                      <ProductImage src={p.imageUrl} alt={p.name} category={p.categorySlug} className="w-full h-full object-cover" />
                    </button>
                    <div className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-950 dark:text-white truncate">{p.name}</div>
                        <div className="text-xs font-mono tabular-nums text-blue-600 dark:text-cyan-400 mt-0.5">
                          {formatINR(p.bestPrice?.priceInr)}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          onToggleFavourite(p.id);
                          setTimeout(fetchDashboard, 300);
                        }}
                        className="text-xs text-rose-500 hover:underline shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No favourite products yet"
                description="Click Save on any laptop, phone, GPU, or component across TECHVERSE to shortlist it here."
              />
            ))}

          {tab === 'recommendations' &&
            (data && data.savedRecommendations.length > 0 ? (
              <div className="space-y-4">
                {data.savedRecommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {rec.extractedRequirements.categorySlug} · {rec.items.length} matches ·{' '}
                        {formatDateShort(rec.createdAt)}
                      </div>
                      <div className="text-sm font-bold text-slate-950 dark:text-white mt-1">{rec.query}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">{rec.summary}</p>
                    </div>
                    <button
                      onClick={() => onOpenRecommendation(rec)}
                      className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white hover:border-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View Results
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No recommendation history yet"
                description="Run a query in AI Tech Advisor while signed in to automatically save your structured results here."
              />
            ))}

          {tab === 'comparisons' &&
            (data && data.comparisonHistory.length > 0 ? (
              <div className="space-y-3">
                {data.comparisonHistory.map((cmp) => (
                  <div
                    key={cmp.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Focus: {cmp.usageFocus} · {formatDateShort(cmp.createdAt)}
                      </div>
                      <div className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
                        {cmp.products.map((p) => p.name).join(' vs ')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No comparison history yet"
                description="Compare 2 to 4 devices side-by-side to track past evaluations here."
              />
            ))}

          {tab === 'preferences' && (
            <form
              onSubmit={handleSavePreferences}
              className="max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">Profile &amp; Buying Defaults</h2>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Display Name</span>
                <input
                  type="text"
                  required
                  value={prefName}
                  onChange={(e) => setPrefName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Default Budget (₹ INR)</span>
                <input
                  type="number"
                  step={5000}
                  value={prefBudget}
                  onChange={(e) => setPrefBudget(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm font-mono tabular-nums text-slate-950 dark:text-white"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Primary Usage</span>
                <select
                  value={prefUsage}
                  onChange={(e) => setPrefUsage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white"
                >
                  <option value="gaming">Gaming</option>
                  <option value="coding">Coding &amp; Engineering</option>
                  <option value="video-editing">Video Editing / Creator</option>
                  <option value="college">College / Everyday</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Preferred Brands</span>
                <input
                  type="text"
                  value={prefBrands}
                  onChange={(e) => setPrefBrands(e.target.value)}
                  placeholder="e.g. Lenovo, AMD, NVIDIA"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white"
                />
              </label>
              <button
                type="submit"
                disabled={savingPrefs}
                className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
              >
                {savingPrefs ? 'Saving...' : 'Save Preferences'}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
