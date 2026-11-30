import React, { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  GitCompareArrows,
  HardDrive,
  Heart,
  Laptop,
  Monitor,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Wrench,
  Zap,
} from 'lucide-react';
import type { ArticleRecord, EnrichedProduct, ProductCategory } from '../shared/types';
import { cn, formatDateShort, formatINR } from '../lib/utils';
import { ProductImage, SkeletonCard } from './ui/Primitives';
import type { PageKey } from './Navbar';
import { apiFetch } from '../lib/api';

const HERO_IMAGE = '/src/assets/images/hero_gaming_setup_1795844717858.jpg';

const EXAMPLE_PROMPTS = [
  'Find a gaming laptop under ₹60,000',
  'Build a gaming PC under ₹80,000',
  'Recommend a smartphone under ₹25,000',
  'Find the best GPU for 1440p gaming',
  'Suggest a laptop for programming and video editing',
];

const FEATURED_PC_PRESETS = [
  {
    title: '1080p High-Refresh Esports Rig',
    budgetInr: 70000,
    usage: 'gaming' as const,
    resolution: '1080p' as const,
    summary: 'Core i5-12400F or Ryzen 5 5600 paired with RTX 4060 / RX 6600, 16GB RAM, and 1TB Gen4 NVMe.',
  },
  {
    title: '1440p Ultra AM5 Gaming Build',
    budgetInr: 115000,
    usage: 'gaming' as const,
    resolution: '1440p' as const,
    summary: 'Ryzen 5 7600 AM5 + DDR5 platform paired with 12GB–16GB 1440p GPU and 750W Gold ATX 3.0 PSU.',
  },
  {
    title: '4K Creator & Rendering Workstation',
    budgetInr: 165000,
    usage: 'workstation' as const,
    resolution: '4k' as const,
    summary: 'Multi-core i7-14700K / Ryzen 7 7800X3D, 32GB DDR5-6000, 2TB Gen4 SSD, and 16GB VRAM GPU.',
  },
];

export function HomeView({
  products,
  categories,
  articles,
  loading,
  favouriteIds,
  compareIds,
  onRunPrompt,
  onNavigate,
  onOpenPcPreset,
  onSelectProduct,
  onToggleFavourite,
  onToggleCompare,
  onSelectTool,
  onOpenArticle,
  onNotify,
}: {
  products: EnrichedProduct[];
  categories: ProductCategory[];
  articles: ArticleRecord[];
  loading: boolean;
  favouriteIds: Set<string>;
  compareIds: Set<string>;
  onRunPrompt: (prompt: string) => void;
  onNavigate: (page: PageKey, category?: string) => void;
  onOpenPcPreset: (budgetInr: number, usage: 'gaming' | 'workstation' | 'streaming' | 'balanced', resolution: '1080p' | '1440p' | '4k') => void;
  onSelectProduct: (product: EnrichedProduct) => void;
  onToggleFavourite: (id: string) => void;
  onToggleCompare: (product: EnrichedProduct) => void;
  onSelectTool: (toolId: string) => void;
  onOpenArticle: (articleId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [heroQuery, setHeroQuery] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const popularLaptops = products.filter((p) => p.categorySlug === 'laptops').slice(0, 3);
  const popularHardware = products
    .filter((p) => p.categorySlug === 'gpus' || p.categorySlug === 'cpus')
    .slice(0, 6);

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = heroQuery.trim();
    if (!trimmed) {
      onNavigate('advisor');
      return;
    }
    if (/build\s+a?\s*.*pc/i.test(trimmed)) {
      const match = trimmed.match(/(\d[\d,]{4,7})|(\d{2,3})\s*k/i);
      const budget = match
        ? match[2]
          ? parseInt(match[2], 10) * 1000
          : parseInt(match[1].replace(/,/g, ''), 10)
        : 80000;
      onOpenPcPreset(Math.min(500000, Math.max(35000, budget)), 'gaming', budget >= 100000 ? '1440p' : '1080p');
      return;
    }
    onRunPrompt(trimmed);
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      await apiFetch('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail.trim() }),
      });
      setNewsletterEmail('');
      onNotify('success', 'Subscribed to TECHVERSE India hardware price-drop & buying digests.');
    } catch (err: any) {
      onNotify('error', err.message || 'Please enter a valid email address.');
    } finally {
      setSubscribing(false);
    }
  };

  const primaryCategories = [
    { slug: 'laptops', name: 'Laptops', icon: Laptop, sub: 'Gaming, coding & OLED' },
    { slug: 'smartphones', name: 'Smartphones', icon: Smartphone, sub: '5G gaming & camera' },
    { slug: 'gpus', name: 'Graphics Cards', icon: Zap, sub: '1080p, 1440p & 4K' },
    { slug: 'cpus', name: 'Processors', icon: Cpu, sub: 'AMD AM4/AM5 & Intel' },
    { slug: 'monitors', name: 'Monitors', icon: Monitor, sub: '144Hz–180Hz IPS & 4K' },
    { slug: 'ssds', name: 'Storage & RAM', icon: HardDrive, sub: 'Gen4 NVMe & DDR5' },
  ];

  return (
    <div className="space-y-24 pb-20">
      {/* 1. HERO SECTION */}
      <section className="relative pt-10 sm:pt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="text-xs font-medium text-blue-600 dark:text-cyan-400 tracking-wide">
                India Hardware Intelligence · Verified INR Pricing · Hybrid AI Advisor
              </div>

              <h1 className="font-display text-4xl sm:text-5xl xl:text-[3.5rem] font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.08]">
                Find the Perfect Tech. Build Your Dream Setup.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Tell us your budget, requirements and intended usage. Our intelligent tech advisor will help you find
                the right devices and hardware for your needs — grounded strictly in real specifications and Indian
                retailer prices.
              </p>

              {/* AI Search Bar */}
              <form onSubmit={handleHeroSubmit} className="w-full max-w-2xl">
                <div className="flex flex-col sm:flex-row gap-2.5 p-2 rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#0E1422] focus-within:border-blue-500 transition-colors">
                  <div className="flex items-center gap-3 flex-1 px-3 py-1.5">
                    <Search className="w-5 h-5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={heroQuery}
                      onChange={(e) => setHeroQuery(e.target.value)}
                      placeholder="e.g. Laptop under ₹60,000 for gaming, coding and video editing..."
                      aria-label="Ask AI Tech Advisor"
                      className="w-full bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Ask Advisor
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>

              {/* Example Prompts */}
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs text-slate-500 dark:text-slate-400">Try a real query:</div>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        if (/build a gaming pc/i.test(prompt)) {
                          onOpenPcPreset(80000, 'gaming', '1080p');
                        } else {
                          onRunPrompt(prompt);
                        }
                      }}
                      className="text-left text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#111726] text-slate-700 dark:text-slate-300 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-300 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={() => onNavigate('pc-builder')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  Open PC Builder
                </button>
                <button
                  onClick={() => onNavigate('compare')}
                  className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                  <GitCompareArrows className="w-4 h-4" />
                  Compare Products Side-by-Side
                </button>
              </div>
            </div>

            {/* Hero Visual Panel */}
            <div className="lg:col-span-5">
              <div className="relative h-full min-h-[300px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0C111D]">
                <ProductImage
                  src={HERO_IMAGE}
                  alt="Custom gaming PC and matte black creator laptop studio setup"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080B12]/90 via-[#080B12]/25 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6">
                  <div className="text-xs text-cyan-300 font-medium">Grounded Hardware Architecture</div>
                  <p className="mt-1 text-sm text-slate-100 leading-snug">
                    Every recommendation is scored on verified database specs, Indian retailer INR street prices, and
                    9-rule physical compatibility validation.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Proof / Platform Capability Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-slate-200 dark:border-slate-800/80">
            <div>
              <div className="text-2xl font-display font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {products.length || 35}+
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Verified hardware SKUs across {categories.length || 15} categories
              </div>
            </div>
            <div>
              <div className="text-2xl font-display font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                9 Rules
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Socket, DDR, clearance, wattage &amp; BIOS validation
              </div>
            </div>
            <div>
              <div className="text-2xl font-display font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                10 Tools
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                PSU, FPS, Bottleneck, PPI, RAM &amp; Upgrade planners
              </div>
            </div>
            <div>
              <div className="text-2xl font-display font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                INR (₹)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Amazon.in, Flipkart, MDComputers, Vedant &amp; PrimeABGB
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW AI TECH ADVISOR WORKS + BROWSE BY CATEGORY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              Hybrid AI Tech Advisor
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Unlike generic chatbots that hallucinate specs or outdated USD prices, TECHVERSE extracts your intent
              into validated constraints, queries our PostgreSQL hardware database, scores every eligible product, and
              explains trade-offs transparently.
            </p>
            <button
              onClick={() => onNavigate('advisor')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline pt-1 cursor-pointer"
            >
              Launch Guided Advisor <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[
              {
                num: '01.',
                title: 'Requirement Extraction',
                desc: 'Understands budget ceilings in INR, workloads (coding, 1440p gaming, Premiere), and brand preferences.',
              },
              {
                num: '02.',
                title: 'Weighted DB Scoring',
                desc: 'Applies hard budget/stock filters, then ranks by Performance (35%), Usage (25%), Value (20%), Features & Reliability.',
              },
              {
                num: '03.',
                title: 'Grounded Trade-Offs',
                desc: 'Highlights Best Overall, Best Value, and Best Performance only when score gaps genuinely earn the tier.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] p-5"
              >
                <div className="text-xs font-mono text-blue-600 dark:text-cyan-400 font-semibold">{step.num}</div>
                <h3 className="mt-2 text-base font-semibold text-slate-950 dark:text-white">{step.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Browse by Device Category */}
        <div>
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Browse by Category</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Explore laptops, phones, discrete GPUs, desktop CPUs, monitors, and PC components.
              </p>
            </div>
            <button
              onClick={() => onNavigate('explore', 'all')}
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              View full catalog
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {primaryCategories.map((c) => {
              const Icon = c.icon;
              return (
                <button
                  key={c.slug}
                  onClick={() => onNavigate('explore', c.slug)}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] p-4 hover:border-blue-500/60 transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <Icon className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                  <div className="mt-3 text-sm font-semibold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {c.name}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{c.sub}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. POPULAR LAPTOPS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Popular Laptops in India</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Verified Demo Data catalog covering gaming, coding, and creator notebooks in INR.
            </p>
          </div>
          <button
            onClick={() => onNavigate('explore', 'laptops')}
            className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            All laptops
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {loading
            ? [1, 2, 3].map((i) => <SkeletonCard key={i} />)
            : popularLaptops.map((laptop) => (
                <div
                  key={laptop.id}
                  className="group rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <button
                    onClick={() => onSelectProduct(laptop)}
                    className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-[#131928] cursor-pointer"
                  >
                    <ProductImage
                      src={laptop.imageUrl}
                      alt={laptop.name}
                      category={laptop.categorySlug}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{laptop.brand}</span>
                        <span aria-hidden="true">·</span>
                        <span>{laptop.specs.ramGb}GB RAM</span>
                        <span aria-hidden="true">·</span>
                        <span>{laptop.specs.refreshRateHz}Hz</span>
                      </div>
                      <button
                        onClick={() => onSelectProduct(laptop)}
                        className="mt-1.5 text-left text-base font-semibold text-slate-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer line-clamp-2"
                      >
                        {laptop.name}
                      </button>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {laptop.shortSummary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                          {formatINR(laptop.bestPrice?.priceInr)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {laptop.bestPrice?.retailerName} · {formatDateShort(laptop.bestPrice?.verifiedAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onToggleCompare(laptop)}
                          title="Add to Compare"
                          className={cn(
                            'p-2 rounded-lg border transition-colors cursor-pointer',
                            compareIds.has(laptop.id)
                              ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-500'
                              : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                          )}
                        >
                          <GitCompareArrows className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onToggleFavourite(laptop.id)}
                          title="Save to Favourites"
                          className={cn(
                            'p-2 rounded-lg border transition-colors cursor-pointer',
                            favouriteIds.has(laptop.id)
                              ? 'border-rose-500/60 bg-rose-500/10 text-rose-500'
                              : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                          )}
                        >
                          <Heart className={cn('w-4 h-4', favouriteIds.has(laptop.id) && 'fill-current')} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
        </div>
      </section>

      {/* 4. GAMING PC CONFIGURATIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
              Verified Gaming PC Configurations
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Click any configuration to generate and customize parts with live socket, DDR, wattage, and clearance checks.
            </p>
          </div>
          <button
            onClick={() => onNavigate('pc-builder')}
            className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            Custom PC Builder
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURED_PC_PRESETS.map((preset) => (
            <div
              key={preset.title}
              className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] p-6 flex flex-col justify-between space-y-5"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{preset.resolution.toUpperCase()} Target</span>
                  <span className="font-mono tabular-nums font-semibold text-blue-600 dark:text-cyan-400">
                    {formatINR(preset.budgetInr)}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-slate-950 dark:text-white">{preset.title}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{preset.summary}</p>
              </div>
              <button
                onClick={() => onOpenPcPreset(preset.budgetInr, preset.usage, preset.resolution)}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
              >
                Configure in PC Builder
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 5. POPULAR CPUS & GPUS + FEATURED TOOLS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
        <div>
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                Popular Processors &amp; Graphics Cards
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Benchmark-indexed silicon from AMD, Intel, and NVIDIA tracked across Indian PC component retailers.
              </p>
            </div>
            <button
              onClick={() => onNavigate('components', 'components')}
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Browse components
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {popularHardware.map((hw) => (
              <div
                key={hw.id}
                onClick={() => onSelectProduct(hw)}
                className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] p-4 flex items-center gap-4 hover:border-blue-500/60 transition-colors cursor-pointer"
              >
                <ProductImage
                  src={hw.imageUrl}
                  alt={hw.name}
                  category={hw.categorySlug}
                  className="w-20 h-20 rounded-lg shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {hw.brand} · {hw.categorySlug === 'gpus' ? `${hw.specs.vramGb}GB ${hw.specs.memoryType}` : `${hw.specs.cores}C/${hw.specs.threads}T · ${hw.specs.socket}`}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-950 dark:text-white truncate">{hw.name}</div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-sm font-mono tabular-nums font-bold text-slate-950 dark:text-white">
                      {formatINR(hw.bestPrice?.priceInr)}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
                      Index {hw.benchmark?.gamingIndex ?? '—'}/100
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Featured Gaming Tools & Comparison Callout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Gaming &amp; Hardware Utilities
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  10 transparent calculators with clear uncertainty labels — zero black-box hype.
                </p>
              </div>
              <button
                onClick={() => onNavigate('tools')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                Open all 10 tools
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { id: 'psu', name: 'PSU Calculator', desc: 'Load & headroom watts' },
                { id: 'bottleneck', name: 'Bottleneck Guide', desc: 'CPU/GPU balance bands' },
                { id: 'fps', name: 'FPS Estimator', desc: '8 titles · 1080p–4K' },
                { id: 'ppi', name: 'Monitor PPI', desc: 'Sharpness & distance' },
                { id: 'budget', name: 'Setup Budget', desc: 'INR split planner' },
                { id: 'upgrade', name: 'Upgrade Advisor', desc: 'Highest-impact swap' },
              ].map((tool) => (
                <button
                  key={tool.id}
                  onClick={() => onSelectTool(tool.id)}
                  className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 bg-slate-50/60 dark:bg-[#111726] transition-colors cursor-pointer"
                >
                  <div className="text-sm font-semibold text-slate-950 dark:text-white">{tool.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{tool.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              <SlidersHorizontal className="w-6 h-6 text-violet-500" />
              <h2 className="mt-4 font-display text-xl font-bold text-slate-950 dark:text-white">
                Contextual Product Comparison
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Compare 2 to 4 laptops, smartphones, GPUs, CPUs, or monitors side-by-side. We highlight real spec
                deltas and recommend per workload instead of declaring one fake universal winner.
              </p>
            </div>
            <button
              onClick={() => onNavigate('compare')}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors cursor-pointer"
            >
              Launch Comparison Tool
            </button>
          </div>
        </div>
      </section>

      {/* 6. WHY TECHVERSE + TECH INSIGHTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-10 border-t border-slate-200 dark:border-slate-800/80">
          <div>
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <h3 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">Zero Hallucinated Listings</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              The AI never invents product models, fake specs, or imaginary prices. When no database product matches
              your budget, TECHVERSE tells you honestly.
            </p>
          </div>
          <div>
            <Wrench className="w-5 h-5 text-blue-500" />
            <h3 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">Deterministic Compatibility</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Swap any PC component individually and immediately verify socket, DDR generation, BIOS notices, GPU mm
              clearance, cooler height, and PSU headroom.
            </p>
          </div>
          <div>
            <Zap className="w-5 h-5 text-cyan-500" />
            <h3 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">Built for Indian Street Pricing</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Every recommendation, budget planner, and PC build targets real INR tiers across Amazon.in, Flipkart,
              MDComputers, Vedant, and PrimeABGB.
            </p>
          </div>
        </div>

        {/* Tech Insights */}
        {articles.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Tech Insights</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Engineering-first Indian hardware buying guides and architecture breakdowns.
                </p>
              </div>
              <button
                onClick={() => onNavigate('insights')}
                className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                All articles
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {articles.slice(0, 3).map((art) => (
                <button
                  key={art.id}
                  onClick={() => onOpenArticle(art.id)}
                  className="text-left group rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D121E] overflow-hidden flex flex-col cursor-pointer"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-[#131928]">
                    <ProductImage
                      src={art.imageUrl}
                      alt={art.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {art.category} · {art.readMinutes} min read · {formatDateShort(art.publishedAt)}
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {art.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{art.excerpt}</p>
                    </div>
                    <div className="text-xs font-medium text-blue-600 dark:text-blue-400">Read guide</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Newsletter Subscription */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
              Get Verified INR Hardware Price Drops
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Weekly digest on Indian GPU street prices, laptop TGP testing, and balanced PC build value shifts.
            </p>
          </div>
          <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="you@example.com"
              className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 min-w-[260px]"
            />
            <button
              type="submit"
              disabled={subscribing}
              className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {subscribing ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
