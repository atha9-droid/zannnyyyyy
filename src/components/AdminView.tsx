import React, { useEffect, useState } from 'react';
import { Download, Plus, RefreshCw, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import { cn, formatDateShort, formatINR } from '../lib/utils';
import type { CompatibilityRule, EnrichedProduct, ProductCategory, Retailer } from '../shared/types';
import { EmptyState } from './ui/Primitives';

interface AdminDashboardPayload {
  metrics: {
    totalUsers: number;
    totalProducts: number;
    totalCategories: number;
    totalRecommendations: number;
    totalSavedBuilds: number;
    totalAffiliateClicks: number;
  };
  users: Array<{ id: string; name: string; email: string; role: string; createdAt: string }>;
  recentRecommendations: Array<{
    id: string;
    query: string;
    categorySlug: string;
    maxBudgetInr: number | null;
    resultCount: number;
    aiPowered: boolean;
    createdAt: string;
  }>;
  compatibilityRules: CompatibilityRule[];
  retailers: Retailer[];
  auditLogs: Array<{
    id: string;
    actorEmail: string;
    action: string;
    targetType: string;
    targetId: string;
    summary: string;
    createdAt: string;
  }>;
}

export function AdminView({
  products,
  categories,
  onProductsChanged,
  onOpenJsonExport,
  onNotify,
}: {
  products: EnrichedProduct[];
  categories: ProductCategory[];
  onProductsChanged: () => void;
  onOpenJsonExport?: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { profile, signInWithGoogle } = useAuth();
  const [adminTab, setAdminTab] = useState<'overview' | 'products' | 'import' | 'rules' | 'users' | 'audit'>('overview');
  const [summary, setSummary] = useState<AdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);

  // Create product form
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newCat, setNewCat] = useState('laptops');
  const [newPrice, setNewPrice] = useState('65000');
  const [newSummary, setNewSummary] = useState('');
  const [newSpecsJson, setNewSpecsJson] = useState('{"ramGb": 16, "storageGb": 512}');
  const [creating, setCreating] = useState(false);

  // Price update inline state
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editPriceVal, setEditPriceVal] = useState('');
  const [editAvail, setEditAvail] = useState<'in_stock' | 'limited_stock' | 'out_of_stock'>('in_stock');

  // CSV bulk import
  const [csvText, setCsvText] = useState(
    'name,brand,categorySlug,priceInr,shortSummary\nASUS ROG Strix G16 (i7-13650HX RTX 4060),ASUS,laptops,124990,16-inch 165Hz gaming & creator laptop with 140W RTX 4060'
  );
  const [importing, setImporting] = useState(false);

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<AdminDashboardPayload>('/api/admin/dashboard');
      setSummary(data);
    } catch (err: any) {
      onNotify('error', err.message || 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile?.role === 'admin') {
      loadAdmin();
    }
  }, [profile?.role]);

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <EmptyState
          title="Administrator Sign-In Required"
          description="Sign in with an authorized TECHVERSE administrator account to access catalog management, pricing verification, compatibility rules, and audit logs."
          actionLabel="Sign In with Google"
          onAction={() => signInWithGoogle()}
        />
      </div>
    );
  }

  if (profile.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-8 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-950 dark:text-white">Access Restricted</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Your account ({profile.email}) has standard member permissions. Administration APIs are enforced with
            server-side role-based access control.
          </p>
        </div>
      </div>
    );
  }

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      let parsedSpecs: Record<string, unknown> = {};
      if (newSpecsJson.trim()) {
        parsedSpecs = JSON.parse(newSpecsJson);
      }
      await apiFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          brand: newBrand.trim(),
          categorySlug: newCat,
          priceInr: Number(newPrice),
          shortSummary: newSummary.trim(),
          specs: parsedSpecs,
          verified: true,
          availability: 'in_stock',
        }),
      });
      setNewName('');
      setNewBrand('');
      setNewSummary('');
      onNotify('success', 'Product created and indexed in Cloud SQL PostgreSQL.');
      onProductsChanged();
      loadAdmin();
    } catch (err: any) {
      onNotify('error', err.message || 'Check product fields and JSON specification syntax.');
    } finally {
      setCreating(false);
    }
  };

  const handleSavePrice = async (productId: string) => {
    try {
      await apiFetch(`/api/admin/products/${productId}`, {
        method: 'PUT',
        body: JSON.stringify({
          priceInr: Number(editPriceVal),
          availability: editAvail,
          verified: true,
        }),
      });
      setEditingPriceId(null);
      onNotify('success', 'Verified INR price updated.');
      onProductsChanged();
      loadAdmin();
    } catch (err: any) {
      onNotify('error', err.message || 'Price update failed.');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await apiFetch(`/api/admin/products/${productId}`, { method: 'DELETE' });
      onNotify('success', 'Product removed from catalog.');
      onProductsChanged();
      loadAdmin();
    } catch (err: any) {
      onNotify('error', err.message || 'Delete failed.');
    }
  };

  const handleImportCsv = async () => {
    setImporting(true);
    try {
      const res = await apiFetch<{ importedCount: number; skipped: string[] }>('/api/admin/products/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csvText }),
      });
      onNotify(
        'success',
        `Imported ${res.importedCount} product(s).${res.skipped.length ? ` Skipped: ${res.skipped.join('; ')}` : ''}`
      );
      onProductsChanged();
      loadAdmin();
    } catch (err: any) {
      onNotify('error', err.message || 'CSV import failed.');
    } finally {
      setImporting(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white focus:outline-none focus:border-blue-500';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-950 dark:text-white">Admin Console</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage products, INR price verification, CSV imports, compatibility rules, recommendations, and audit logs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenJsonExport && (
            <button
              type="button"
              onClick={onOpenJsonExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download JSON Files
            </button>
          )}
          <button
            onClick={loadAdmin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
            Refresh Data
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            ['Total Users', summary.metrics.totalUsers],
            ['Catalog SKUs', summary.metrics.totalProducts],
            ['Categories', summary.metrics.totalCategories],
            ['AI Advisor Runs', summary.metrics.totalRecommendations],
            ['Saved PC Builds', summary.metrics.totalSavedBuilds],
            ['Retailer Clicks', summary.metrics.totalAffiliateClicks],
          ].map(([label, val]) => (
            <div
              key={String(label)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-4"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
              <div className="mt-1 text-2xl font-display font-mono tabular-nums font-bold text-slate-950 dark:text-white">
                {val}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'overview' as const, label: 'Overview & Activity' },
          { id: 'products' as const, label: `Products & Prices (${products.length})` },
          { id: 'import' as const, label: 'CSV Import' },
          { id: 'rules' as const, label: 'Rules & Retailers' },
          { id: 'users' as const, label: 'Users' },
          { id: 'audit' as const, label: 'Audit Logs' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setAdminTab(t.id)}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer',
              adminTab === t.id
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-[#0D121E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {adminTab === 'overview' && summary && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
            Recent AI Recommendation Requests
          </h2>
          {summary.recentRecommendations.length === 0 ? (
            <p className="text-sm text-slate-500">No recommendation queries logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Query</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Budget</th>
                    <th className="py-2 pr-4">Matches</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {summary.recentRecommendations.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white max-w-md truncate">
                        {r.query}
                      </td>
                      <td className="py-2.5 pr-4 capitalize text-slate-500">{r.categorySlug}</td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums">
                        {r.maxBudgetInr ? formatINR(r.maxBudgetInr) : 'Any'}
                      </td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums">{r.resultCount}</td>
                      <td className="py-2.5 text-slate-500">{formatDateShort(r.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Products & Prices Management */}
      {adminTab === 'products' && (
        <div className="space-y-8">
          <form
            onSubmit={handleCreateProduct}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-base font-bold text-slate-950 dark:text-white">
              <Plus className="w-4 h-4 text-blue-500" />
              Add Verified Product
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Product Name" className={inputCls} />
              <input required value={newBrand} onChange={(e) => setNewBrand(e.target.value)} placeholder="Brand (e.g. Lenovo)" className={inputCls} />
              <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className={inputCls}>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
              <input required type="number" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder="Price in INR" className={inputCls} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input required value={newSummary} onChange={(e) => setNewSummary(e.target.value)} placeholder="Short verified specification summary" className={inputCls} />
              <input value={newSpecsJson} onChange={(e) => setNewSpecsJson(e.target.value)} placeholder='Structured Specs JSON e.g. {"ramGb":16}' className={cn(inputCls, 'font-mono text-xs')} />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
            >
              {creating ? 'Creating...' : 'Create Product'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm min-w-[720px]">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Price (INR)</th>
                  <th className="p-4">Availability</th>
                  <th className="p-4">Verified</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {products.map((p) => {
                  const isEditing = editingPriceId === p.id;
                  return (
                    <tr key={p.id}>
                      <td className="p-4 font-medium text-slate-900 dark:text-white">
                        <div>{p.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.brand} {p.isDemoData ? '· DEMO DATA' : '· Live Entry'}
                        </div>
                      </td>
                      <td className="p-4 capitalize text-slate-500">{p.categorySlug}</td>
                      <td className="p-4 font-mono tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editPriceVal}
                            onChange={(e) => setEditPriceVal(e.target.value)}
                            className="w-28 rounded border border-blue-500 bg-slate-50 dark:bg-[#111726] px-2 py-1 text-xs"
                          />
                        ) : (
                          formatINR(p.bestPrice?.priceInr)
                        )}
                      </td>
                      <td className="p-4">
                        {isEditing ? (
                          <select
                            value={editAvail}
                            onChange={(e) => setEditAvail(e.target.value as any)}
                            className="rounded border border-blue-500 bg-slate-50 dark:bg-[#111726] px-2 py-1 text-xs"
                          >
                            <option value="in_stock">In Stock</option>
                            <option value="limited_stock">Limited Stock</option>
                            <option value="out_of_stock">Out of Stock</option>
                          </select>
                        ) : (
                          <span className="capitalize text-xs">{p.bestPrice?.availability.replace('_', ' ')}</span>
                        )}
                      </td>
                      <td className="p-4 text-xs text-slate-500">{formatDateShort(p.bestPrice?.verifiedAt)}</td>
                      <td className="p-4 text-right space-x-2 whitespace-nowrap">
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => handleSavePrice(p.id)}
                              className="text-xs font-semibold text-emerald-500 hover:underline cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingPriceId(null)}
                              className="text-xs text-slate-500 hover:underline cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                setEditingPriceId(p.id);
                                setEditPriceVal(String(p.bestPrice?.priceInr ?? ''));
                                setEditAvail((p.bestPrice?.availability as any) || 'in_stock');
                              }}
                              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              Edit Price
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(p.id)}
                              aria-label={`Delete ${p.name}`}
                              className="inline-flex text-rose-500 hover:text-rose-400 cursor-pointer align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CSV Import */}
      {adminTab === 'import' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-950 dark:text-white">
            <Upload className="w-4 h-4 text-blue-500" />
            Bulk CSV Catalog Import
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Columns: <code>name,brand,categorySlug,priceInr,shortSummary</code>. Duplicate slugs are automatically
            rejected and every import is recorded in Audit Logs.
          </p>
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] p-3 text-xs font-mono text-slate-950 dark:text-white"
          />
          <button
            onClick={handleImportCsv}
            disabled={importing}
            className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            {importing ? 'Importing...' : 'Run Validated CSV Import'}
          </button>
        </div>
      )}

      {/* Compatibility Rules & Retailers */}
      {adminTab === 'rules' && summary && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Active PC Compatibility Rules
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.compatibilityRules.map((rule) => (
                <div key={rule.id} className="py-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">{rule.name}</span>
                    <span className="font-mono text-slate-500">{rule.categoryPair}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{rule.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Approved Indian Retailers
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.retailers.map((ret) => (
                <div key={ret.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{ret.name}</div>
                    <div className="text-xs text-slate-500">{ret.domain}</div>
                  </div>
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    {ret.trusted ? 'Verified Partner' : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Users */}
      {adminTab === 'users' && summary && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {summary.users.map((u) => (
                <tr key={u.id}>
                  <td className="p-4 font-medium text-slate-900 dark:text-white">{u.name}</td>
                  <td className="p-4 text-slate-600 dark:text-slate-300">{u.email}</td>
                  <td className="p-4 capitalize font-mono text-xs">{u.role}</td>
                  <td className="p-4 text-slate-500">{formatDateShort(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Audit Logs */}
      {adminTab === 'audit' && summary && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">Administrative Audit Trail</h2>
          {summary.auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500">No administrative mutations recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {summary.auditLogs.map((log) => (
                <div key={log.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-blue-600 dark:text-cyan-400">{log.action}</span>
                    <span className="mx-2 text-slate-400">·</span>
                    <span className="text-slate-800 dark:text-slate-200">{log.summary}</span>
                  </div>
                  <div className="text-slate-500">
                    {log.actorEmail} · {formatDateShort(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
