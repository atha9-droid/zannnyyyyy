import React, { useEffect, useState } from 'react';
import { Download, Moon, Sun } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { apiFetch } from './lib/api';
import type {
  ArticleRecord,
  EnrichedProduct,
  PcBuildState,
  ProductCategory,
  RecommendationResponse,
} from './shared/types';
import { Navbar, type PageKey } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { AdvisorView } from './components/AdvisorView';
import { PcBuilderView } from './components/PcBuilderView';
import { ExploreView } from './components/ExploreView';
import { CompareView } from './components/CompareView';
import { ToolsView } from './components/ToolsView';
import { InsightsView } from './components/InsightsView';
import { DashboardView } from './components/DashboardView';
import { AdminView } from './components/AdminView';
import { JsonExportModal } from './components/JsonExportModal';
import { ProductDetailModal, ToastStack, type ToastItem } from './components/ui/Primitives';

function TechverseShell() {
  const { profile, signInWithGoogle } = useAuth();
  const [activePage, setActivePage] = useState<PageKey>('home');
  const [exploreCategory, setExploreCategory] = useState<string>('all');
  const [activeToolId, setActiveToolId] = useState<string>('psu');
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Catalog state loaded from Cloud SQL PostgreSQL
  const [products, setProducts] = useState<EnrichedProduct[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [articles, setArticles] = useState<ArticleRecord[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  // Interactive cross-page state
  const [advisorPrompt, setAdvisorPrompt] = useState<string | null>(null);
  const [advisorResponse, setAdvisorResponse] = useState<RecommendationResponse | null>(null);
  const [pcPreset, setPcPreset] = useState<{
    budgetInr: number;
    usage: 'gaming' | 'workstation' | 'streaming' | 'balanced';
    resolution: '1080p' | '1440p' | '4k';
  } | null>(null);
  const [loadedBuild, setLoadedBuild] = useState<PcBuildState | null>(null);

  const [compareList, setCompareList] = useState<EnrichedProduct[]>([]);
  const [favouriteIds, setFavouriteIds] = useState<Set<string>>(new Set());
  const [detailProduct, setDetailProduct] = useState<EnrichedProduct | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = (type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  const loadCatalog = async () => {
    setCatalogLoading(true);
    try {
      const [prodRes, catRes, artRes] = await Promise.all([
        apiFetch<{ products: EnrichedProduct[] }>('/api/products?pageSize=100'),
        apiFetch<{ categories: ProductCategory[] }>('/api/categories'),
        apiFetch<{ articles: ArticleRecord[] }>('/api/articles'),
      ]);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
      setArticles(artRes.articles);
    } catch (err: any) {
      notify('error', err.message || 'Unable to load hardware catalog.');
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  // Load user's saved favourites when signed in
  useEffect(() => {
    if (!profile) {
      setFavouriteIds(new Set());
      return;
    }
    apiFetch<{ favourites: EnrichedProduct[] }>('/api/user/favourites')
      .then((res) => setFavouriteIds(new Set(res.favourites.map((f) => f.id))))
      .catch(() => {});
  }, [profile?.id]);

  const handleNavigate = (page: PageKey, category?: string) => {
    if (category) setExploreCategory(category);
    else if (page === 'explore') setExploreCategory('devices');
    else if (page === 'components') setExploreCategory('components');
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFavourite = async (productId: string) => {
    if (!profile) {
      notify('info', 'Sign in with Google to save favourites across sessions.');
      try {
        await signInWithGoogle();
      } catch {
        return;
      }
    }
    try {
      const res = await apiFetch<{ favourited: boolean }>('/api/user/favourites', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      setFavouriteIds((prev) => {
        const next = new Set(prev);
        if (res.favourited) next.add(productId);
        else next.delete(productId);
        return next;
      });
      notify('success', res.favourited ? 'Saved to favourites.' : 'Removed from favourites.');
    } catch (err: any) {
      notify('error', err.message || 'Unable to update favourites.');
    }
  };

  const handleToggleCompare = (product: EnrichedProduct) => {
    setCompareList((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      if (exists) {
        notify('info', `Removed ${product.brand} item from comparison.`);
        return prev.filter((p) => p.id !== product.id);
      }
      // Keep items within same category if switching category
      const sameCategory = prev.filter((p) => p.categorySlug === product.categorySlug);
      if (sameCategory.length >= 4) {
        notify('info', 'Comparison supports up to 4 products at once.');
        return sameCategory;
      }
      notify('success', `Added to Compare (${sameCategory.length + 1}/4).`);
      return [...sameCategory, product];
    });
  };

  const handleTrackRetailerClick = (productId: string, retailerId: string) => {
    apiFetch('/api/affiliate/click', {
      method: 'POST',
      body: JSON.stringify({ productId, retailerId }),
    }).catch(() => {});
  };

  const compareIds = new Set(compareList.map((p) => p.id));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#080B12] dark:text-slate-100 transition-colors">
      <Navbar
        activePage={activePage}
        compareCount={compareList.length}
        onNavigate={handleNavigate}
        onSelectTool={(toolId) => {
          setActiveToolId(toolId);
          handleNavigate('tools');
        }}
      />

      <main className="flex-1">
        {activePage === 'home' && (
          <HomeView
            products={products}
            categories={categories}
            articles={articles}
            loading={catalogLoading}
            favouriteIds={favouriteIds}
            compareIds={compareIds}
            onRunPrompt={(prompt) => {
              setAdvisorPrompt(prompt);
              handleNavigate('advisor');
            }}
            onNavigate={handleNavigate}
            onOpenPcPreset={(budgetInr, usage, resolution) => {
              setPcPreset({ budgetInr, usage, resolution });
              handleNavigate('pc-builder');
            }}
            onSelectProduct={setDetailProduct}
            onToggleFavourite={handleToggleFavourite}
            onToggleCompare={handleToggleCompare}
            onSelectTool={(toolId) => {
              setActiveToolId(toolId);
              handleNavigate('tools');
            }}
            onOpenArticle={(articleId) => {
              setActiveArticleId(articleId);
              handleNavigate('insights');
            }}
            onNotify={notify}
          />
        )}

        {activePage === 'advisor' && (
          <AdvisorView
            categories={categories}
            initialPrompt={advisorPrompt}
            initialResponse={advisorResponse}
            favouriteIds={favouriteIds}
            compareIds={compareIds}
            onClearInitialPrompt={() => setAdvisorPrompt(null)}
            onSelectProduct={setDetailProduct}
            onToggleFavourite={handleToggleFavourite}
            onToggleCompare={handleToggleCompare}
            onTrackRetailerClick={handleTrackRetailerClick}
            onNotify={notify}
          />
        )}

        {activePage === 'pc-builder' && (
          <PcBuilderView
            products={products}
            initialPreset={pcPreset}
            loadedBuild={loadedBuild}
            onClearPreset={() => setPcPreset(null)}
            onSelectProduct={setDetailProduct}
            onTrackRetailerClick={handleTrackRetailerClick}
            onNotify={notify}
          />
        )}

        {(activePage === 'explore' || activePage === 'components') && (
          <ExploreView
            categories={categories}
            initialCategory={exploreCategory}
            favouriteIds={favouriteIds}
            compareIds={compareIds}
            onSelectProduct={setDetailProduct}
            onToggleFavourite={handleToggleFavourite}
            onToggleCompare={handleToggleCompare}
          />
        )}

        {activePage === 'compare' && (
          <CompareView
            products={products}
            compareList={compareList}
            onSetCompareList={setCompareList}
            onNotify={notify}
          />
        )}

        {activePage === 'tools' && (
          <ToolsView
            products={products}
            initialToolId={activeToolId}
            onSelectProduct={setDetailProduct}
            onNotify={notify}
          />
        )}

        {activePage === 'insights' && (
          <InsightsView
            articles={articles}
            initialArticleId={activeArticleId}
            onClearInitial={() => setActiveArticleId(null)}
          />
        )}

        {activePage === 'dashboard' && (
          <DashboardView
            onSelectProduct={setDetailProduct}
            onToggleFavourite={handleToggleFavourite}
            onLoadBuildInBuilder={(b) => {
              setLoadedBuild(b);
              handleNavigate('pc-builder');
            }}
            onOpenRecommendation={(rec) => {
              setAdvisorResponse(rec);
              handleNavigate('advisor');
            }}
            onOpenAdmin={() => handleNavigate('admin')}
            onNotify={notify}
          />
        )}

        {activePage === 'admin' && (
          <AdminView
            products={products}
            categories={categories}
            onProductsChanged={loadCatalog}
            onOpenJsonExport={() => setExportModalOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#070A10]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-4 space-y-3">
            <div className="font-display text-lg font-extrabold tracking-tight text-slate-950 dark:text-white">
              TECHVERSE
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
              Intelligent hardware discovery, INR street pricing, and deterministic PC compatibility validation built
              for Indian gamers, developers, and creators. Seed listings are clearly labelled as Demo Data.
            </p>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            </button>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">Platform</div>
            <div className="flex flex-col gap-2 text-slate-500 dark:text-slate-400">
              <button onClick={() => handleNavigate('advisor')} className="text-left hover:text-blue-500 cursor-pointer">AI Tech Advisor</button>
              <button onClick={() => handleNavigate('pc-builder')} className="text-left hover:text-blue-500 cursor-pointer">PC Builder</button>
              <button onClick={() => handleNavigate('explore', 'devices')} className="text-left hover:text-blue-500 cursor-pointer">Explore Devices</button>
              <button onClick={() => handleNavigate('components', 'components')} className="text-left hover:text-blue-500 cursor-pointer">PC Components</button>
              <button onClick={() => handleNavigate('compare')} className="text-left hover:text-blue-500 cursor-pointer">Product Comparison</button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">Hardware Utilities</div>
            <div className="flex flex-col gap-2 text-slate-500 dark:text-slate-400">
              {[
                { id: 'psu', label: 'PSU Calculator' },
                { id: 'bottleneck', label: 'Bottleneck Estimator' },
                { id: 'fps', label: 'FPS Estimator' },
                { id: 'ppi', label: 'Monitor PPI Calculator' },
                { id: 'upgrade', label: 'PC Upgrade Advisor' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setActiveToolId(t.id);
                    handleNavigate('tools');
                  }}
                  className="text-left hover:text-blue-500 cursor-pointer"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">Account</div>
            <div className="flex flex-col gap-2 text-slate-500 dark:text-slate-400">
              <button onClick={() => handleNavigate('dashboard')} className="text-left hover:text-blue-500 cursor-pointer">User Dashboard</button>
              <button onClick={() => handleNavigate('insights')} className="text-left hover:text-blue-500 cursor-pointer">Tech Insights</button>
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-left text-blue-600 dark:text-cyan-400 hover:underline font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download JSON Files
              </button>
              {profile?.role === 'admin' && (
                <button onClick={() => handleNavigate('admin')} className="text-left hover:text-cyan-400 cursor-pointer">Admin Console</button>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-slate-200 dark:border-slate-800/80 py-4 px-4 sm:px-6 text-center text-xs text-slate-500 dark:text-slate-400">
          © {new Date().getFullYear()} TECHVERSE India · All prices displayed in INR (₹)
        </div>
      </footer>

      <ProductDetailModal
        product={detailProduct}
        isFavourited={detailProduct ? favouriteIds.has(detailProduct.id) : false}
        isCompared={detailProduct ? compareIds.has(detailProduct.id) : false}
        onClose={() => setDetailProduct(null)}
        onToggleFavourite={handleToggleFavourite}
        onToggleCompare={handleToggleCompare}
        onTrackRetailerClick={handleTrackRetailerClick}
      />

      <JsonExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onNotify={notify}
      />

      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <TechverseShell />
    </AuthProvider>
  );
}
