import React, { useEffect, useState } from 'react';
import { AlertTriangle, Cpu, Gauge, HardDrive, Info, Layers, Monitor, Sliders, Wrench, Zap } from 'lucide-react';
import type { EnrichedProduct } from '../shared/types';
import { apiFetch } from '../lib/api';
import { cn, formatINR } from '../lib/utils';

const TOOL_LIST = [
  { id: 'psu', name: 'PSU Calculator', short: 'Wattage & headroom', icon: Zap },
  { id: 'bottleneck', name: 'Bottleneck Estimator', short: 'CPU/GPU balance guide', icon: Gauge },
  { id: 'fps', name: 'FPS Estimator', short: '8 titles · 1080p to 4K', icon: Monitor },
  { id: 'gpu-compare', name: 'GPU Comparison', short: 'VRAM, TDP & raster', icon: Layers },
  { id: 'cpu-compare', name: 'CPU Comparison', short: 'Cores, clocks & Cinebench', icon: Cpu },
  { id: 'ram', name: 'RAM Calculator', short: 'Capacity & DDR speed', icon: Sliders },
  { id: 'storage', name: 'Storage Calculator', short: 'Games & 4K footage', icon: HardDrive },
  { id: 'ppi', name: 'Monitor PPI Calculator', short: 'Pixel density & distance', icon: Monitor },
  { id: 'budget', name: 'Setup Budget Planner', short: 'INR setup allocation', icon: Sliders },
  { id: 'upgrade', name: 'PC Upgrade Advisor', short: 'Highest-impact INR swap', icon: Wrench },
];

export function ToolsView({
  products,
  initialToolId,
  onSelectProduct,
  onNotify,
}: {
  products: EnrichedProduct[];
  initialToolId: string;
  onSelectProduct: (product: EnrichedProduct) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [activeTool, setActiveTool] = useState(initialToolId || 'psu');

  useEffect(() => {
    if (initialToolId) setActiveTool(initialToolId);
  }, [initialToolId]);

  const cpus = products.filter((p) => p.categorySlug === 'cpus');
  const gpus = products.filter((p) => p.categorySlug === 'gpus');

  // 1. PSU Calculator state
  const [psuCpuId, setPsuCpuId] = useState('');
  const [psuGpuId, setPsuGpuId] = useState('');
  const [psuRamSticks, setPsuRamSticks] = useState(2);
  const [psuNvme, setPsuNvme] = useState(1);
  const [psuSata, setPsuSata] = useState(0);
  const [psuFans, setPsuFans] = useState(4);
  const [psuOc, setPsuOc] = useState(false);
  const [psuResult, setPsuResult] = useState<any>(null);

  // 2. Bottleneck state
  const [bnCpuId, setBnCpuId] = useState('');
  const [bnGpuId, setBnGpuId] = useState('');
  const [bnRes, setBnRes] = useState<'1080p' | '1440p' | '4k'>('1080p');
  const [bnWorkload, setBnWorkload] = useState<'gaming' | 'esports' | 'rendering'>('gaming');
  const [bnResult, setBnResult] = useState<any>(null);

  // 3. FPS Estimator state
  const [fpsCpuId, setFpsCpuId] = useState('');
  const [fpsGpuId, setFpsGpuId] = useState('');
  const [fpsRes, setFpsRes] = useState<'1080p' | '1440p' | '4k'>('1080p');
  const [fpsQuality, setFpsQuality] = useState<'medium' | 'high' | 'ultra'>('high');
  const [fpsResult, setFpsResult] = useState<any>(null);

  // 4 & 5. GPU / CPU Comparison state
  const [gpuA, setGpuA] = useState('');
  const [gpuB, setGpuB] = useState('');
  const [cpuA, setCpuA] = useState('');
  const [cpuB, setCpuB] = useState('');

  // 6. RAM Calculator state
  const [ramUsage, setRamUsage] = useState<'everyday' | 'gaming' | 'coding' | 'video-editing' | '3d-ai'>('gaming');
  const [ramMulti, setRamMulti] = useState<'light' | 'moderate' | 'heavy'>('moderate');
  const [ramYears, setRamYears] = useState(4);
  const [ramResult, setRamResult] = useState<any>(null);

  // 7. Storage Calculator state
  const [stAaa, setStAaa] = useState(5);
  const [stEsports, setStEsports] = useState(3);
  const [stVideoHrs, setStVideoHrs] = useState(2);
  const [stPhotos, setStPhotos] = useState(80);
  const [stResult, setStResult] = useState<any>(null);

  // 8. Monitor PPI state
  const [ppiW, setPpiW] = useState(2560);
  const [ppiH, setPpiH] = useState(1440);
  const [ppiDiag, setPpiDiag] = useState(27);
  const [ppiResult, setPpiResult] = useState<any>(null);

  // 9. Budget Planner state
  const [planBudget, setPlanBudget] = useState(100000);
  const [planMonitor, setPlanMonitor] = useState(true);
  const [planPeriph, setPlanPeriph] = useState(true);
  const [planFurniture, setPlanFurniture] = useState(false);
  const [planFocus, setPlanFocus] = useState<'gaming' | 'creator' | 'competitive'>('gaming');
  const [planResult, setPlanResult] = useState<any>(null);

  // 10. Upgrade Advisor state
  const [upCpu, setUpCpu] = useState<'entry' | 'mid' | 'high'>('mid');
  const [upGpu, setUpGpu] = useState<'integrated' | 'entry' | 'mid' | 'high'>('entry');
  const [upRam, setUpRam] = useState(8);
  const [upNvme, setUpNvme] = useState(false);
  const [upPsu, setUpPsu] = useState(550);
  const [upBudget, setUpBudget] = useState(35000);
  const [upGoal, setUpGoal] = useState<'gaming-1080p' | 'gaming-1440p' | 'video-editing' | 'general-speed'>('gaming-1080p');
  const [upResult, setUpResult] = useState<any>(null);

  useEffect(() => {
    if (cpus.length && !psuCpuId) {
      setPsuCpuId(cpus[0].id);
      setBnCpuId(cpus[0].id);
      setFpsCpuId(cpus[0].id);
      setCpuA(cpus[0].id);
      setCpuB(cpus[Math.min(2, cpus.length - 1)].id);
    }
    if (gpus.length && !psuGpuId) {
      setPsuGpuId(gpus[Math.min(1, gpus.length - 1)].id);
      setBnGpuId(gpus[Math.min(1, gpus.length - 1)].id);
      setFpsGpuId(gpus[Math.min(1, gpus.length - 1)].id);
      setGpuA(gpus[Math.min(1, gpus.length - 1)].id);
      setGpuB(gpus[Math.min(3, gpus.length - 1)].id);
    }
  }, [cpus.length, gpus.length]);

  const runPsu = async () => {
    try {
      const data = await apiFetch('/api/tools/psu-calculator', {
        method: 'POST',
        body: JSON.stringify({
          cpuId: psuCpuId || undefined,
          gpuId: psuGpuId || undefined,
          ramSticks: psuRamSticks,
          nvmeDrives: psuNvme,
          sataDrives: psuSata,
          fansCount: psuFans,
          overclocking: psuOc,
        }),
      });
      setPsuResult(data);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const runBottleneck = async () => {
    try {
      const data = await apiFetch('/api/tools/bottleneck', {
        method: 'POST',
        body: JSON.stringify({ cpuId: bnCpuId, gpuId: bnGpuId, resolution: bnRes, workload: bnWorkload }),
      });
      setBnResult(data);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const runFps = async () => {
    try {
      const data = await apiFetch('/api/tools/fps-estimator', {
        method: 'POST',
        body: JSON.stringify({ cpuId: fpsCpuId, gpuId: fpsGpuId, resolution: fpsRes, quality: fpsQuality }),
      });
      setFpsResult(data);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const runRam = async () => {
    try {
      setRamResult(
        await apiFetch('/api/tools/ram-calculator', {
          method: 'POST',
          body: JSON.stringify({ usage: ramUsage, multitasking: ramMulti, futureProofYears: ramYears }),
        })
      );
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const runStorage = async () => {
    try {
      setStResult(
        await apiFetch('/api/tools/storage-calculator', {
          method: 'POST',
          body: JSON.stringify({
            aaaGamesCount: stAaa,
            esportsGamesCount: stEsports,
            video4kHours: stVideoHrs,
            photosRawGb: stPhotos,
            osAndAppsGb: 150,
          }),
        })
      );
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const runPpi = async () => {
    try {
      setPpiResult(
        await apiFetch('/api/tools/ppi-calculator', {
          method: 'POST',
          body: JSON.stringify({ widthPx: ppiW, heightPx: ppiH, diagonalInches: ppiDiag }),
        })
      );
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const runBudgetPlan = async () => {
    try {
      setPlanResult(
        await apiFetch('/api/tools/budget-planner', {
          method: 'POST',
          body: JSON.stringify({
            totalBudgetInr: planBudget,
            includeMonitor: planMonitor,
            includePeripherals: planPeriph,
            includeDeskChair: planFurniture,
            focus: planFocus,
          }),
        })
      );
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const runUpgrade = async () => {
    try {
      setUpResult(
        await apiFetch('/api/tools/upgrade-advisor', {
          method: 'POST',
          body: JSON.stringify({
            currentCpuTier: upCpu,
            currentGpuTier: upGpu,
            currentRamGb: upRam,
            hasNvmeSsd: upNvme,
            psuWatts: upPsu,
            upgradeBudgetInr: upBudget,
            goal: upGoal,
          }),
        })
      );
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const selectedGpuA = gpus.find((g) => g.id === gpuA);
  const selectedGpuB = gpus.find((g) => g.id === gpuB);
  const selectedCpuA = cpus.find((c) => c.id === cpuA);
  const selectedCpuB = cpus.find((c) => c.id === cpuB);

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] px-3 py-2 text-sm text-slate-950 dark:text-white focus:outline-none focus:border-blue-500';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight">
          Gaming &amp; Hardware Utilities
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Ten interactive hardware calculators powered by verified catalog specifications and transparent estimation
          methodologies.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Sidebar Tool Switcher */}
        <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-2.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
          {TOOL_LIST.map((tool, index) => {
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={cn(
                  'text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer',
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                )}
              >
                <div className="text-xs font-semibold truncate">
                  {String(index + 1).padStart(2, '0')}. {tool.name}
                </div>
                <div className={cn('text-[11px] truncate', active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400')}>
                  {tool.short}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Tool Workspace */}
        <div className="lg:col-span-9 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] p-6 sm:p-8 space-y-6">
          {/* 1. PSU Calculator */}
          {activeTool === 'psu' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">PSU Wattage Calculator</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Estimates peak system load and recommends safe 80+ Bronze/Gold wattage with transient-spike headroom.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Processor (CPU)</span>
                  <select value={psuCpuId} onChange={(e) => setPsuCpuId(e.target.value)} className={inputCls}>
                    {cpus.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.specs.tdpWatts}W)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Graphics Card (GPU)</span>
                  <select value={psuGpuId} onChange={(e) => setPsuGpuId(e.target.value)} className={inputCls}>
                    {gpus.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.specs.tdpWatts}W)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">RAM Modules</span>
                  <input type="number" min={1} max={8} value={psuRamSticks} onChange={(e) => setPsuRamSticks(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">NVMe SSDs / SATA Drives</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" min={0} max={6} value={psuNvme} onChange={(e) => setPsuNvme(Number(e.target.value))} className={inputCls} aria-label="NVMe drives" />
                    <input type="number" min={0} max={8} value={psuSata} onChange={(e) => setPsuSata(Number(e.target.value))} className={inputCls} aria-label="SATA drives" />
                  </div>
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={psuOc} onChange={(e) => setPsuOc(e.target.checked)} className="rounded" />
                  Include CPU/GPU overclocking headroom (+15%)
                </label>
                <button onClick={runPsu} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer">
                  Calculate PSU Requirement
                </button>
              </div>

              {psuResult && (
                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Estimated Peak Load</div>
                      <div className="text-2xl font-mono tabular-nums font-bold text-slate-950 dark:text-white mt-1">
                        {psuResult.estimatedLoadWatts}W
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Recommended PSU</div>
                      <div className="text-2xl font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400 mt-1">
                        {psuResult.recommendedWattage}W
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Suggested Efficiency Tier</div>
                      <div className="text-sm font-semibold text-slate-950 dark:text-white mt-2">{psuResult.efficiencyTier}</div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{psuResult.methodologyNote}</p>
                  {psuResult.suggestedPsus?.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Matching Verified PSUs in Catalog</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {psuResult.suggestedPsus.map((p: EnrichedProduct) => (
                          <button
                            key={p.id}
                            onClick={() => onSelectProduct(p)}
                            className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 cursor-pointer flex items-center justify-between gap-3"
                          >
                            <span className="text-xs font-semibold text-slate-900 dark:text-white">{p.name}</span>
                            <span className="text-xs font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400 shrink-0">
                              {formatINR(p.bestPrice?.priceInr)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. Bottleneck Estimator */}
          {activeTool === 'bottleneck' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">CPU / GPU Balance &amp; Bottleneck Guide</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Evaluates whether your CPU and GPU are well-paired for your resolution and workload.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Processor (CPU)</span>
                  <select value={bnCpuId} onChange={(e) => setBnCpuId(e.target.value)} className={inputCls}>
                    {cpus.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Graphics Card (GPU)</span>
                  <select value={bnGpuId} onChange={(e) => setBnGpuId(e.target.value)} className={inputCls}>
                    {gpus.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Display Resolution</span>
                  <select value={bnRes} onChange={(e) => setBnRes(e.target.value as any)} className={inputCls}>
                    <option value="1080p">1080p Full HD</option>
                    <option value="1440p">1440p QHD</option>
                    <option value="4k">4K UHD</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Primary Workload</span>
                  <select value={bnWorkload} onChange={(e) => setBnWorkload(e.target.value as any)} className={inputCls}>
                    <option value="gaming">AAA Single-Player Gaming</option>
                    <option value="esports">High-FPS Competitive Esports</option>
                    <option value="rendering">3D Rendering / Video Export</option>
                  </select>
                </label>
              </div>
              <button onClick={runBottleneck} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer">
                Analyze Hardware Balance
              </button>

              {bnResult && (
                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Balance Classification</div>
                      <div className="text-2xl font-display font-bold text-slate-950 dark:text-white mt-0.5">
                        {bnResult.limitingComponent}
                      </div>
                      <div className="text-xs font-mono text-blue-600 dark:text-cyan-400 mt-1">{bnResult.imbalanceBand}</div>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      CPU Index {bnResult.cpuIndex}/100 · GPU Index {bnResult.gpuIndex}/100
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{bnResult.guidance}</p>
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{bnResult.uncertaintyDisclaimer}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. FPS Estimator */}
          {activeTool === 'fps' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Game FPS Range Estimator</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Benchmark-indexed frame-rate range estimates across 8 popular titles at 1080p, 1440p, or 4K.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">CPU</span>
                  <select value={fpsCpuId} onChange={(e) => setFpsCpuId(e.target.value)} className={inputCls}>
                    {cpus.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">GPU</span>
                  <select value={fpsGpuId} onChange={(e) => setFpsGpuId(e.target.value)} className={inputCls}>
                    {gpus.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Resolution</span>
                  <select value={fpsRes} onChange={(e) => setFpsRes(e.target.value as any)} className={inputCls}>
                    <option value="1080p">1080p</option>
                    <option value="1440p">1440p</option>
                    <option value="4k">4K</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Graphics Preset</span>
                  <select value={fpsQuality} onChange={(e) => setFpsQuality(e.target.value as any)} className={inputCls}>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="ultra">Ultra</option>
                  </select>
                </label>
              </div>
              <button onClick={runFps} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer">
                Estimate FPS Ranges
              </button>

              {fpsResult && (
                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="py-2.5 pr-4">Game Title</th>
                          <th className="py-2.5 pr-4">Category</th>
                          <th className="py-2.5 pr-4">Estimated Range</th>
                          <th className="py-2.5">Playability Tier</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {fpsResult.games.map((g: any) => (
                          <tr key={g.title}>
                            <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{g.title}</td>
                            <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">{g.genre}</td>
                            <td className="py-3 pr-4 font-mono tabular-nums font-semibold text-blue-600 dark:text-cyan-400">
                              {g.estimatedRange}
                            </td>
                            <td className="py-3 text-xs text-slate-600 dark:text-slate-300">{g.playability}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111726] p-3.5 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
                    <span>{fpsResult.uncertaintyDisclaimer}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. GPU Comparison */}
          {activeTool === 'gpu-compare' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Head-to-Head GPU Comparison</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Compare 1080p/1440p/4K indices, VRAM, power draw, card length, and Indian INR value.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <select value={gpuA} onChange={(e) => setGpuA(e.target.value)} className={inputCls}>
                  {gpus.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <select value={gpuB} onChange={(e) => setGpuB(e.target.value)} className={inputCls}>
                  {gpus.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
              {selectedGpuA && selectedGpuB && (
                <table className="w-full text-sm border-t border-slate-200 dark:border-slate-800">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {[
                      ['Street Price (INR)', formatINR(selectedGpuA.bestPrice?.priceInr), formatINR(selectedGpuB.bestPrice?.priceInr)],
                      ['VRAM', `${selectedGpuA.specs.vramGb}GB ${selectedGpuA.specs.memoryType}`, `${selectedGpuB.specs.vramGb}GB ${selectedGpuB.specs.memoryType}`],
                      ['1080p Benchmark Index', `${selectedGpuA.benchmark?.gpuScore1080p ?? '—'}/100`, `${selectedGpuB.benchmark?.gpuScore1080p ?? '—'}/100`],
                      ['1440p Benchmark Index', `${selectedGpuA.benchmark?.gpuScore1440p ?? '—'}/100`, `${selectedGpuB.benchmark?.gpuScore1440p ?? '—'}/100`],
                      ['4K Benchmark Index', `${selectedGpuA.benchmark?.gpuScore4k ?? '—'}/100`, `${selectedGpuB.benchmark?.gpuScore4k ?? '—'}/100`],
                      ['TDP Power Draw', `${selectedGpuA.specs.tdpWatts}W`, `${selectedGpuB.specs.tdpWatts}W`],
                      ['Card Length', `${selectedGpuA.specs.cardLengthMm}mm`, `${selectedGpuB.specs.cardLengthMm}mm`],
                      ['Recommended PSU', `${selectedGpuA.specs.recommendedPsuWatts}W`, `${selectedGpuB.specs.recommendedPsuWatts}W`],
                    ].map(([label, a, b]) => (
                      <tr key={label}>
                        <td className="py-3 text-xs text-slate-500 dark:text-slate-400">{label}</td>
                        <td className="py-3 font-mono tabular-nums font-medium text-slate-950 dark:text-white">{a}</td>
                        <td className="py-3 font-mono tabular-nums font-medium text-slate-950 dark:text-white">{b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* 5. CPU Comparison */}
          {activeTool === 'cpu-compare' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Head-to-Head CPU Comparison</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Compare cores, threads, socket platform, TDP, and Cinebench single/multi-core benchmarks.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <select value={cpuA} onChange={(e) => setCpuA(e.target.value)} className={inputCls}>
                  {cpus.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={cpuB} onChange={(e) => setCpuB(e.target.value)} className={inputCls}>
                  {cpus.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              {selectedCpuA && selectedCpuB && (
                <table className="w-full text-sm border-t border-slate-200 dark:border-slate-800">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {[
                      ['Street Price (INR)', formatINR(selectedCpuA.bestPrice?.priceInr), formatINR(selectedCpuB.bestPrice?.priceInr)],
                      ['Socket', String(selectedCpuA.specs.socket), String(selectedCpuB.specs.socket)],
                      ['Cores / Threads', `${selectedCpuA.specs.cores}C / ${selectedCpuA.specs.threads}T`, `${selectedCpuB.specs.cores}C / ${selectedCpuB.specs.threads}T`],
                      ['Boost Clock', `${selectedCpuA.specs.boostClockGhz} GHz`, `${selectedCpuB.specs.boostClockGhz} GHz`],
                      ['TDP Power', `${selectedCpuA.specs.tdpWatts}W`, `${selectedCpuB.specs.tdpWatts}W`],
                      ['Single-Core (R23 Demo)', String(selectedCpuA.benchmark?.singleCoreScore ?? '—'), String(selectedCpuB.benchmark?.singleCoreScore ?? '—')],
                      ['Multi-Core (R23 Demo)', String(selectedCpuA.benchmark?.multiCoreScore ?? '—'), String(selectedCpuB.benchmark?.multiCoreScore ?? '—')],
                      ['Integrated Graphics', selectedCpuA.specs.integratedGraphics ? 'Yes' : 'No', selectedCpuB.specs.integratedGraphics ? 'Yes' : 'No'],
                    ].map(([label, a, b]) => (
                      <tr key={label}>
                        <td className="py-3 text-xs text-slate-500 dark:text-slate-400">{label}</td>
                        <td className="py-3 font-mono tabular-nums font-medium text-slate-950 dark:text-white">{a}</td>
                        <td className="py-3 font-mono tabular-nums font-medium text-slate-950 dark:text-white">{b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* 6. RAM Calculator */}
          {activeTool === 'ram' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">RAM Capacity &amp; Speed Calculator</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Calculate ideal memory capacity and dual-channel kit layout for your workflow.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Primary Workload</span>
                  <select value={ramUsage} onChange={(e) => setRamUsage(e.target.value as any)} className={inputCls}>
                    <option value="everyday">Everyday / College</option>
                    <option value="gaming">AAA Gaming</option>
                    <option value="coding">Software Dev &amp; Docker</option>
                    <option value="video-editing">4K Video Editing</option>
                    <option value="3d-ai">3D Rendering / Local AI</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Multitasking Load</span>
                  <select value={ramMulti} onChange={(e) => setRamMulti(e.target.value as any)} className={inputCls}>
                    <option value="light">Light (Few Tabs)</option>
                    <option value="moderate">Moderate (Browser + App)</option>
                    <option value="heavy">Heavy (Discord + OBS + VMs)</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Keep PC For (Years)</span>
                  <input type="number" min={1} max={7} value={ramYears} onChange={(e) => setRamYears(Number(e.target.value))} className={inputCls} />
                </label>
              </div>
              <button onClick={runRam} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer">
                Calculate RAM Needs
              </button>
              {ramResult && (
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="text-3xl font-display font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400">
                    {ramResult.recommendedGb} GB Recommended
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Layout: {ramResult.channelConfig} · Minimum: {ramResult.minimumGb}GB
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{ramResult.explanation}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{ramResult.speedAdvice}</p>
                </div>
              )}
            </div>
          )}

          {/* 7. Storage Calculator */}
          {activeTool === 'storage' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">SSD &amp; Storage Capacity Calculator</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Sizes your NVMe SSD with 25% free-space headroom to avoid drive slowdown.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">AAA Games Installed</span>
                  <input type="number" min={0} max={50} value={stAaa} onChange={(e) => setStAaa(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Esports Titles</span>
                  <input type="number" min={0} max={30} value={stEsports} onChange={(e) => setStEsports(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">4K Footage (Hours)</span>
                  <input type="number" min={0} max={200} value={stVideoHrs} onChange={(e) => setStVideoHrs(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Photos / Projects (GB)</span>
                  <input type="number" min={0} max={5000} value={stPhotos} onChange={(e) => setStPhotos(Number(e.target.value))} className={inputCls} />
                </label>
              </div>
              <button onClick={runStorage} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer">
                Calculate Storage
              </button>
              {stResult && (
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-2xl font-display font-bold text-blue-600 dark:text-cyan-400">{stResult.tierAdvice}</div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Active Data: {stResult.estimatedUsedGb} GB · Recommended Total: {stResult.recommendedCapacityGb} GB
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{stResult.explanation}</p>
                </div>
              )}
            </div>
          )}

          {/* 8. Monitor PPI Calculator */}
          {activeTool === 'ppi' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Monitor PPI &amp; Sharpness Calculator</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Calculates pixels per inch (PPI), dot pitch, and retina viewing distance for any display.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: '24" 1080p', w: 1920, h: 1080, d: 24 },
                  { label: '27" 1440p', w: 2560, h: 1440, d: 27 },
                  { label: '27" 4K', w: 3840, h: 2160, d: 27 },
                  { label: '34" Ultrawide', w: 3440, h: 1440, d: 34 },
                ].map((pr) => (
                  <button
                    key={pr.label}
                    type="button"
                    onClick={() => {
                      setPpiW(pr.w);
                      setPpiH(pr.h);
                      setPpiDiag(pr.d);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:border-blue-500 cursor-pointer"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Width (px)</span>
                  <input type="number" value={ppiW} onChange={(e) => setPpiW(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Height (px)</span>
                  <input type="number" value={ppiH} onChange={(e) => setPpiH(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Diagonal (inches)</span>
                  <input type="number" step="0.1" value={ppiDiag} onChange={(e) => setPpiDiag(Number(e.target.value))} className={inputCls} />
                </label>
              </div>
              <button onClick={runPpi} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer">
                Calculate PPI
              </button>
              {ppiResult && (
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <div className="text-xs text-slate-500">Pixel Density</div>
                    <div className="text-2xl font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400">
                      {ppiResult.ppi} PPI
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Dot Pitch</div>
                    <div className="text-xl font-mono tabular-nums font-semibold text-slate-950 dark:text-white">
                      {ppiResult.dotPitchMm} mm
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Retina Distance</div>
                    <div className="text-xl font-mono tabular-nums font-semibold text-slate-950 dark:text-white">
                      {ppiResult.retinaDistanceCm} cm
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Megapixels</div>
                    <div className="text-xl font-mono tabular-nums font-semibold text-slate-950 dark:text-white">
                      {ppiResult.totalMegapixels} MP
                    </div>
                  </div>
                  <div className="col-span-full text-sm text-slate-700 dark:text-slate-300">{ppiResult.sharpnessRating}</div>
                </div>
              )}
            </div>
          )}

          {/* 9. Gaming Setup Budget Planner */}
          {activeTool === 'budget' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Gaming Setup Budget Planner (INR)</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Splits your total INR budget cleanly across PC hardware, display, peripherals, and desk/UPS.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Total Setup Budget (₹ INR)</span>
                  <input type="number" step={5000} min={35000} max={1500000} value={planBudget} onChange={(e) => setPlanBudget(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Setup Focus</span>
                  <select value={planFocus} onChange={(e) => setPlanFocus(e.target.value as any)} className={inputCls}>
                    <option value="gaming">Balanced AAA Gaming</option>
                    <option value="competitive">Competitive Esports (High Hz + Mouse)</option>
                    <option value="creator">Creator / Video Editing (Color Display)</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-5 text-sm text-slate-700 dark:text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={planMonitor} onChange={(e) => setPlanMonitor(e.target.checked)} /> Include Monitor
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={planPeriph} onChange={(e) => setPlanPeriph(e.target.checked)} /> Include Peripherals
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={planFurniture} onChange={(e) => setPlanFurniture(e.target.checked)} /> Include Desk / Chair / UPS
                </label>
              </div>
              <button onClick={runBudgetPlan} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer">
                Generate Budget Split
              </button>
              {planResult && (
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {planResult.allocations.map((a: any) => (
                      <div key={a.label} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-semibold text-slate-950 dark:text-white">
                            {a.label} ({a.sharePct}%)
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{a.notes}</div>
                        </div>
                        <div className="text-base font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400 shrink-0">
                          {formatINR(a.amountInr)}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{planResult.indianBuyerTip}</p>
                </div>
              )}
            </div>
          )}

          {/* 10. PC Upgrade Advisor */}
          {activeTool === 'upgrade' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">PC Upgrade Advisor</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Finds the highest-impact upgrades from our verified catalog inside your INR upgrade budget.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Current CPU Tier</span>
                  <select value={upCpu} onChange={(e) => setUpCpu(e.target.value as any)} className={inputCls}>
                    <option value="entry">Older / Entry (4-Core / i3 / Ryzen 3)</option>
                    <option value="mid">Mid-Range (6-Core i5 / Ryzen 5)</option>
                    <option value="high">High-End (8-Core+ i7 / Ryzen 7)</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Current GPU Tier</span>
                  <select value={upGpu} onChange={(e) => setUpGpu(e.target.value as any)} className={inputCls}>
                    <option value="integrated">Integrated Graphics Only</option>
                    <option value="entry">Older Entry (GTX 1650 / 1050 Ti)</option>
                    <option value="mid">Mid-Range (RTX 3060 / RX 6600)</option>
                    <option value="high">High-End (RTX 4070+)</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Current RAM (GB)</span>
                  <input type="number" value={upRam} onChange={(e) => setUpRam(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Current PSU (Watts)</span>
                  <input type="number" step={50} value={upPsu} onChange={(e) => setUpPsu(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Upgrade Budget (₹ INR)</span>
                  <input type="number" step={2000} value={upBudget} onChange={(e) => setUpBudget(Number(e.target.value))} className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Upgrade Goal</span>
                  <select value={upGoal} onChange={(e) => setUpGoal(e.target.value as any)} className={inputCls}>
                    <option value="gaming-1080p">Smooth 1080p Gaming</option>
                    <option value="gaming-1440p">1440p High/Ultra Gaming</option>
                    <option value="video-editing">Video Editing / Productivity</option>
                    <option value="general-speed">General Speed &amp; Boot Time</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={upNvme} onChange={(e) => setUpNvme(e.target.checked)} /> I already boot from an NVMe SSD
                </label>
                <button onClick={runUpgrade} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer">
                  Recommend Upgrades
                </button>
              </div>

              {upResult && (
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{upResult.summary}</div>
                  {upResult.recommendations.map((rec: any) => (
                    <div
                      key={rec.priority}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111726] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-bold text-slate-950 dark:text-white">
                          Priority {rec.priority}: {rec.component}
                        </div>
                        <span className="text-sm font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400">
                          {formatINR(rec.estimatedCostInr)}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{rec.impact}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{rec.reason}</p>
                      {rec.suggestedProduct && (
                        <button
                          onClick={() => onSelectProduct(rec.suggestedProduct)}
                          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          View verified part: {rec.suggestedProduct.name}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
