import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '../lib/utils';

export type PageKey =
  | 'home'
  | 'advisor'
  | 'pc-builder'
  | 'explore'
  | 'components'
  | 'compare'
  | 'tools'
  | 'insights'
  | 'dashboard'
  | 'admin';

export function Navbar({
  activePage,
  compareCount,
  onNavigate,
  onSelectTool,
}: {
  activePage: PageKey;
  compareCount: number;
  onNavigate: (page: PageKey, category?: string) => void;
  onSelectTool: (toolId: string) => void;
}) {
  const { profile } = useAuth();
  const [openDropdown, setOpenDropdown] = useState<'explore' | 'tools' | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const linkClass = (active: boolean) =>
    cn(
      'text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1',
      active
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
    );

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#080B12]/90 backdrop-blur-md"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          onClick={() => {
            onNavigate('home');
            setOpenDropdown(null);
          }}
          className="font-display text-lg font-extrabold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          TECHVERSE
        </button>

        {/* Zone 2: Clean single-line navigation links with dropdown menus */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
          <button onClick={() => onNavigate('advisor')} className={linkClass(activePage === 'advisor')}>
            AI Advisor
          </button>

          <button onClick={() => onNavigate('pc-builder')} className={linkClass(activePage === 'pc-builder')}>
            PC Builder
          </button>

          {/* Explore & Components dropdown */}
          <div className="relative">
            <button
              onClick={() => setOpenDropdown(openDropdown === 'explore' ? null : 'explore')}
              className={cn(
                linkClass(activePage === 'explore' || activePage === 'components'),
                'inline-flex items-center gap-1'
              )}
              aria-expanded={openDropdown === 'explore'}
            >
              Catalog
              <ChevronDown className="w-3.5 h-3.5 opacity-75" />
            </button>
            {openDropdown === 'explore' && (
              <div className="absolute left-0 top-full mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] shadow-xl p-2 grid grid-cols-1 gap-0.5 z-50">
                <button
                  onClick={() => {
                    onNavigate('explore', 'devices');
                    setOpenDropdown(null);
                  }}
                  className="text-left px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer"
                >
                  Explore Devices
                </button>
                <button
                  onClick={() => {
                    onNavigate('components', 'components');
                    setOpenDropdown(null);
                  }}
                  className="text-left px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer"
                >
                  PC Components
                </button>
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                {[
                  { label: 'Laptops', slug: 'laptops' },
                  { label: 'Smartphones', slug: 'smartphones' },
                  { label: 'Graphics Cards (GPUs)', slug: 'gpus' },
                  { label: 'Processors (CPUs)', slug: 'cpus' },
                  { label: 'Monitors', slug: 'monitors' },
                ].map((item) => (
                  <button
                    key={item.slug}
                    onClick={() => {
                      onNavigate('explore', item.slug);
                      setOpenDropdown(null);
                    }}
                    className="text-left px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button onClick={() => onNavigate('compare')} className={linkClass(activePage === 'compare')}>
            Compare{compareCount > 0 ? ` (${compareCount})` : ''}
          </button>

          {/* Tools & Insights dropdown */}
          <div className="relative">
            <button
              onClick={() => setOpenDropdown(openDropdown === 'tools' ? null : 'tools')}
              className={cn(
                linkClass(activePage === 'tools' || activePage === 'insights'),
                'inline-flex items-center gap-1'
              )}
              aria-expanded={openDropdown === 'tools'}
            >
              Tools &amp; Insights
              <ChevronDown className="w-3.5 h-3.5 opacity-75" />
            </button>
            {openDropdown === 'tools' && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] shadow-xl p-2 grid grid-cols-1 gap-0.5 z-50">
                <button
                  onClick={() => {
                    onNavigate('tools');
                    setOpenDropdown(null);
                  }}
                  className="text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer"
                >
                  All 10 Gaming Tools
                </button>
                {[
                  { id: 'psu', label: 'PSU Calculator' },
                  { id: 'bottleneck', label: 'Bottleneck Estimator' },
                  { id: 'fps', label: 'FPS Estimator' },
                  { id: 'budget', label: 'Setup Budget Planner' },
                  { id: 'upgrade', label: 'PC Upgrade Advisor' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      onSelectTool(t.id);
                      setOpenDropdown(null);
                    }}
                    className="text-left px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    {t.label}
                  </button>
                ))}
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <button
                  onClick={() => {
                    onNavigate('insights');
                    setOpenDropdown(null);
                  }}
                  className="text-left px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer"
                >
                  Tech Insights
                </button>
                {profile?.role === 'admin' && (
                  <button
                    onClick={() => {
                      onNavigate('admin');
                      setOpenDropdown(null);
                    }}
                    className="text-left px-3 py-2 rounded-lg text-sm text-cyan-600 dark:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer"
                  >
                    Admin Console
                  </button>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Single primary action on desktop + menu trigger on mobile */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onNavigate('dashboard')}
            className="hidden sm:inline-flex items-center px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {profile ? profile.name.split(' ')[0] : 'Sign In'}
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F1A] px-4 py-4 space-y-1">
          {[
            { key: 'home' as PageKey, label: 'Home' },
            { key: 'advisor' as PageKey, label: 'AI Tech Advisor' },
            { key: 'pc-builder' as PageKey, label: 'PC Builder' },
            { key: 'explore' as PageKey, label: 'Explore Devices' },
            { key: 'components' as PageKey, label: 'Components' },
            { key: 'compare' as PageKey, label: `Product Comparison${compareCount ? ` (${compareCount})` : ''}` },
            { key: 'tools' as PageKey, label: 'Gaming Tools' },
            { key: 'insights' as PageKey, label: 'Tech Insights' },
            { key: 'dashboard' as PageKey, label: profile ? 'User Dashboard' : 'Login / Register' },
            ...(profile?.role === 'admin' ? [{ key: 'admin' as PageKey, label: 'Admin Dashboard' }] : []),
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => {
                onNavigate(item.key, item.key === 'components' ? 'components' : undefined);
                setMobileOpen(false);
              }}
              className={cn(
                'block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer',
                activePage === item.key
                  ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
