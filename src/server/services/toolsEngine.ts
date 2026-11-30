import type { EnrichedProduct } from '../../shared/types.ts';
import { getAllEnrichedProducts } from '../../db/repository.ts';

export interface ComparisonResult {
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

const SPEC_LABELS: Record<string, { label: string; higherIsBetter?: boolean; suffix?: string }> = {
  cpu: { label: 'Processor' },
  gpu: { label: 'Graphics' },
  ramGb: { label: 'Memory (RAM)', higherIsBetter: true, suffix: ' GB' },
  ramType: { label: 'Memory Type' },
  storageGb: { label: 'Storage Capacity', higherIsBetter: true, suffix: ' GB' },
  displaySizeInches: { label: 'Display Size', suffix: '"' },
  resolution: { label: 'Resolution' },
  refreshRateHz: { label: 'Refresh Rate', higherIsBetter: true, suffix: ' Hz' },
  panelType: { label: 'Panel / Color Gamut' },
  batteryWh: { label: 'Battery (Wh)', higherIsBetter: true, suffix: ' Wh' },
  batteryMah: { label: 'Battery (mAh)', higherIsBetter: true, suffix: ' mAh' },
  weightKg: { label: 'Weight', higherIsBetter: false, suffix: ' kg' },
  weightGrams: { label: 'Weight', higherIsBetter: false, suffix: ' g' },
  upgradeability: { label: 'Upgradeability' },
  socket: { label: 'Socket' },
  cores: { label: 'CPU Cores', higherIsBetter: true },
  threads: { label: 'CPU Threads', higherIsBetter: true },
  boostClockGhz: { label: 'Boost Clock', higherIsBetter: true, suffix: ' GHz' },
  tdpWatts: { label: 'Power Draw (TDP)', higherIsBetter: false, suffix: ' W' },
  vramGb: { label: 'VRAM', higherIsBetter: true, suffix: ' GB' },
  memoryType: { label: 'VRAM Type' },
  cardLengthMm: { label: 'Card Length', higherIsBetter: false, suffix: ' mm' },
  recommendedPsuWatts: { label: 'Recommended PSU', higherIsBetter: false, suffix: ' W' },
  ports: { label: 'Ports & Connectivity' },
};

export function compareProducts(products: EnrichedProduct[], usageFocus: string): ComparisonResult {
  // Collect all spec keys present in at least one product
  const keySet = new Set<string>();
  for (const p of products) {
    for (const k of Object.keys(p.specs)) {
      if (SPEC_LABELS[k] && p.specs[k] != null) keySet.add(k);
    }
  }

  const specRows: ComparisonResult['specRows'] = [];

  // Price row first (lower is better)
  const validPrices = products.map((p) => p.bestPrice?.priceInr).filter((v): v is number => v != null);
  const minPrice = validPrices.length ? Math.min(...validPrices) : null;
  specRows.push({
    key: 'priceInr',
    label: 'Verified Street Price (INR)',
    values: products.map((p) => ({
      productId: p.id,
      display: p.bestPrice ? `₹${p.bestPrice.priceInr.toLocaleString('en-IN')}` : 'Unavailable',
      isWinner: minPrice != null && p.bestPrice?.priceInr === minPrice && validPrices.length > 1,
    })),
  });

  // Benchmark rows
  const gamingScores = products.map((p) => p.benchmark?.gamingIndex ?? 0);
  const maxGaming = Math.max(...gamingScores);
  specRows.push({
    key: 'gamingIndex',
    label: 'Gaming Benchmark Index',
    values: products.map((p) => ({
      productId: p.id,
      display: p.benchmark ? `${p.benchmark.gamingIndex} / 100` : 'N/A',
      isWinner: (p.benchmark?.gamingIndex ?? 0) === maxGaming && maxGaming > 0 && new Set(gamingScores).size > 1,
    })),
  });

  const prodScores = products.map((p) => p.benchmark?.productivityIndex ?? 0);
  const maxProd = Math.max(...prodScores);
  specRows.push({
    key: 'productivityIndex',
    label: 'Productivity Benchmark Index',
    values: products.map((p) => ({
      productId: p.id,
      display: p.benchmark ? `${p.benchmark.productivityIndex} / 100` : 'N/A',
      isWinner: (p.benchmark?.productivityIndex ?? 0) === maxProd && maxProd > 0 && new Set(prodScores).size > 1,
    })),
  });

  for (const key of keySet) {
    const meta = SPEC_LABELS[key];
    const nums = products
      .map((p) => p.specs[key])
      .filter((v): v is number => typeof v === 'number');
    let bestNum: number | null = null;
    if (meta.higherIsBetter !== undefined && nums.length > 1 && new Set(nums).size > 1) {
      bestNum = meta.higherIsBetter ? Math.max(...nums) : Math.min(...nums);
    }

    specRows.push({
      key,
      label: meta.label,
      values: products.map((p) => {
        const raw = p.specs[key];
        const display =
          raw == null
            ? '—'
            : typeof raw === 'boolean'
            ? raw
              ? 'Yes'
              : 'No'
            : Array.isArray(raw)
            ? raw.join(', ')
            : `${raw}${meta.suffix ?? ''}`;
        return {
          productId: p.id,
          display,
          isWinner: bestNum != null && typeof raw === 'number' && raw === bestNum,
        };
      }),
    });
  }

  // Build contextual conclusions based on intended usage — NEVER claiming one universal winner
  const bestForGaming = [...products].sort((a, b) => (b.benchmark?.gamingIndex ?? 0) - (a.benchmark?.gamingIndex ?? 0))[0];
  const bestForProductivity = [...products].sort((a, b) => (b.benchmark?.productivityIndex ?? 0) - (a.benchmark?.productivityIndex ?? 0))[0];
  const bestForValue = [...products].sort((a, b) => {
    const valA = ((a.benchmark?.gamingIndex ?? 60) + (a.benchmark?.productivityIndex ?? 60)) / Math.max(1, (a.bestPrice?.priceInr ?? 999999) / 10000);
    const valB = ((b.benchmark?.gamingIndex ?? 60) + (b.benchmark?.productivityIndex ?? 60)) / Math.max(1, (b.bestPrice?.priceInr ?? 999999) / 10000);
    return valB - valA;
  })[0];

  const contextualConclusions: ComparisonResult['contextualConclusions'] = [
    {
      persona: 'For Gaming & Frame Rates',
      recommendedProductId: bestForGaming.id,
      recommendedProductName: bestForGaming.name,
      reason: `Leads the selected group with a ${bestForGaming.benchmark?.gamingIndex ?? '—'}/100 gaming index (${bestForGaming.specs.gpu || bestForGaming.specs.vramGb ? `${bestForGaming.specs.gpu ?? `${bestForGaming.specs.vramGb}GB VRAM`}` : bestForGaming.shortSummary}).`,
    },
    {
      persona: 'For Productivity & Creator Workloads',
      recommendedProductId: bestForProductivity.id,
      recommendedProductName: bestForProductivity.name,
      reason: `Highest multi-tasking and workflow index (${bestForProductivity.benchmark?.productivityIndex ?? '—'}/100) suited for coding, editing, and sustained workloads.`,
    },
    {
      persona: 'For Budget-Conscious Value (INR)',
      recommendedProductId: bestForValue.id,
      recommendedProductName: bestForValue.name,
      reason: `Delivers the strongest performance-per-rupee at ${bestForValue.bestPrice ? `₹${bestForValue.bestPrice.priceInr.toLocaleString('en-IN')}` : 'current pricing'}.`,
    },
  ];

  // Prioritize the user's selected usageFocus at the top
  if (usageFocus === 'productivity') {
    contextualConclusions.sort((a) => (a.persona.includes('Productivity') ? -1 : 1));
  } else if (usageFocus === 'value') {
    contextualConclusions.sort((a) => (a.persona.includes('Value') ? -1 : 1));
  }

  return {
    products,
    categorySlug: products[0]?.categorySlug ?? 'laptops',
    specRows,
    contextualConclusions,
    disclaimer:
      'No single device is universally better for every buyer. Choose based on your primary workload, upgrade plans, and verified INR street price.',
  };
}

// --- 10 Gaming & Hardware Utility Calculators ---

export async function calculatePsu(input: {
  cpuId?: string;
  gpuId?: string;
  customCpuTdp?: number;
  customGpuTdp?: number;
  ramSticks: number;
  nvmeDrives: number;
  sataDrives: number;
  fansCount: number;
  overclocking: boolean;
}) {
  const all = await getAllEnrichedProducts();
  const cpu = input.cpuId ? all.find((p) => p.id === input.cpuId) : undefined;
  const gpu = input.gpuId ? all.find((p) => p.id === input.gpuId) : undefined;

  const cpuWatts = cpu?.specs.tdpWatts ?? input.customCpuTdp ?? 65;
  const gpuWatts = gpu?.specs.tdpWatts ?? input.customGpuTdp ?? 150;
  const ocMultiplier = input.overclocking ? 1.15 : 1.0;

  const motherboardBase = 55;
  const ramWatts = input.ramSticks * 5;
  const storageWatts = input.nvmeDrives * 7 + input.sataDrives * 10;
  const coolingWatts = input.fansCount * 4 + 10;

  const estimatedLoadWatts = Math.round((cpuWatts + gpuWatts) * ocMultiplier + motherboardBase + ramWatts + storageWatts + coolingWatts);
  const recommendedWattage = Math.max(
    gpu?.specs.recommendedPsuWatts ?? 450,
    Math.ceil((estimatedLoadWatts * 1.4) / 50) * 50
  );

  const efficiencyTier = recommendedWattage >= 750 ? '80+ Gold (ATX 3.0 recommended)' : recommendedWattage >= 600 ? '80+ Bronze / Gold' : '80+ Bronze';
  const suggestedPsus = all
    .filter((p) => p.categorySlug === 'psus' && (p.specs.wattage ?? 0) >= recommendedWattage)
    .sort((a, b) => (a.bestPrice?.priceInr ?? 0) - (b.bestPrice?.priceInr ?? 0))
    .slice(0, 2);

  return {
    estimatedLoadWatts,
    recommendedWattage,
    efficiencyTier,
    headroomPercent: Math.round(((recommendedWattage - estimatedLoadWatts) / recommendedWattage) * 100),
    breakdown: {
      cpuWatts: Math.round(cpuWatts * ocMultiplier),
      gpuWatts: Math.round(gpuWatts * ocMultiplier),
      motherboardBase,
      ramWatts,
      storageWatts,
      coolingWatts,
    },
    suggestedPsus,
    methodologyNote:
      'Estimate includes 40% efficiency and transient-spike headroom. Power draw varies by GPU board partner and peak boost duration.',
  };
}

export async function estimateBottleneck(input: {
  cpuId: string;
  gpuId: string;
  resolution: '1080p' | '1440p' | '4k';
  workload: 'gaming' | 'esports' | 'rendering';
}) {
  const all = await getAllEnrichedProducts();
  const cpu = all.find((p) => p.id === input.cpuId);
  const gpu = all.find((p) => p.id === input.gpuId);
  if (!cpu || !gpu) {
    throw new Error('Selected CPU or GPU was not found in the verified hardware database.');
  }

  const cpuScore = input.workload === 'rendering' ? cpu.benchmark?.productivityIndex ?? 75 : cpu.benchmark?.gamingIndex ?? 75;
  const gpuScore =
    input.resolution === '4k'
      ? gpu.benchmark?.gpuScore4k ?? 50
      : input.resolution === '1440p'
      ? gpu.benchmark?.gpuScore1440p ?? 70
      : gpu.benchmark?.gpuScore1080p ?? 80;

  // Resolution shifts load toward GPU at higher resolutions
  const resWeight = input.resolution === '1080p' ? (input.workload === 'esports' ? 1.15 : 1.0) : input.resolution === '1440p' ? 0.88 : 0.72;
  const effectiveCpuNeed = gpuScore * resWeight;
  const diff = effectiveCpuNeed - cpuScore;

  let limitingComponent: 'Balanced' | 'CPU-Limited' | 'GPU-Limited' = 'Balanced';
  let imbalanceBand = 'Low (<8% estimated variance)';
  let guidance = `Well-balanced pairing for ${input.resolution} ${input.workload}. Both components can operate near their intended sweet spot.`;

  if (diff > 10) {
    limitingComponent = 'CPU-Limited';
    imbalanceBand = diff > 22 ? 'Noticeable (~15–25% potential CPU ceiling in CPU-heavy scenes)' : 'Moderate (~8–15% in CPU-heavy titles)';
    guidance = `At ${input.resolution}, ${gpu.name} can outpace ${cpu.name} in CPU-bound games. Stepping up to 1440p or a faster CPU improves 1% low frame stability.`;
  } else if (diff < -14) {
    limitingComponent = 'GPU-Limited';
    imbalanceBand = diff < -26 ? 'High GPU utilization (CPU has ample spare headroom)' : 'Normal GPU-bound gaming profile';
    guidance = `Your ${cpu.name} has generous headroom over ${gpu.name} at ${input.resolution}. This is ideal for smooth frame times and leaves room for a future GPU upgrade.`;
  }

  return {
    cpuName: cpu.name,
    gpuName: gpu.name,
    resolution: input.resolution,
    workload: input.workload,
    cpuIndex: cpuScore,
    gpuIndex: gpuScore,
    limitingComponent,
    imbalanceBand,
    guidance,
    uncertaintyDisclaimer:
      'Important: Hardware "bottleneck" cannot be reduced to a single universal percentage. Actual behavior depends heavily on game engine, ray tracing, graphics preset, and RAM speed. Treat this as a directional balance guide, not an exact FPS measurement.',
  };
}

const GAME_PROFILES = [
  { title: 'Valorant', type: 'esports', base1080p: 310, base1440p: 255, base4k: 165, cpuWeight: 0.65 },
  { title: 'Counter-Strike 2', type: 'esports', base1080p: 240, base1440p: 185, base4k: 110, cpuWeight: 0.55 },
  { title: 'GTA V (Enhanced High)', type: 'aaa', base1080p: 145, base1440p: 112, base4k: 68, cpuWeight: 0.35 },
  { title: 'Cyberpunk 2077 (High, Raster)', type: 'aaa', base1080p: 98, base1440p: 72, base4k: 40, cpuWeight: 0.25 },
  { title: 'Forza Horizon 5 (Ultra)', type: 'aaa', base1080p: 138, base1440p: 108, base4k: 68, cpuWeight: 0.25 },
  { title: 'Red Dead Redemption 2 (High)', type: 'aaa', base1080p: 112, base1440p: 86, base4k: 52, cpuWeight: 0.25 },
  { title: 'Apex Legends (High)', type: 'esports', base1080p: 205, base1440p: 158, base4k: 94, cpuWeight: 0.4 },
  { title: 'Black Myth: Wukong (High)', type: 'aaa', base1080p: 82, base1440p: 60, base4k: 34, cpuWeight: 0.2 },
];

export async function estimateFps(input: {
  cpuId: string;
  gpuId: string;
  resolution: '1080p' | '1440p' | '4k';
  quality: 'medium' | 'high' | 'ultra';
}) {
  const all = await getAllEnrichedProducts();
  const cpu = all.find((p) => p.id === input.cpuId);
  const gpu = all.find((p) => p.id === input.gpuId);
  if (!cpu || !gpu) throw new Error('Selected CPU or GPU not found.');

  const cpuFactor = (cpu.benchmark?.gamingIndex ?? 75) / 85;
  const gpuRaw =
    input.resolution === '4k'
      ? gpu.benchmark?.gpuScore4k ?? 50
      : input.resolution === '1440p'
      ? gpu.benchmark?.gpuScore1440p ?? 75
      : gpu.benchmark?.gpuScore1080p ?? 85;
  const gpuFactor = gpuRaw / 82;

  const qualityMult = input.quality === 'medium' ? 1.24 : input.quality === 'ultra' ? 0.84 : 1.0;

  const games = GAME_PROFILES.map((g) => {
    const base = input.resolution === '4k' ? g.base4k : input.resolution === '1440p' ? g.base1440p : g.base1080p;
    const blended = gpuFactor * (1 - g.cpuWeight) + cpuFactor * g.cpuWeight;
    const avgFps = Math.max(18, Math.round(base * blended * qualityMult));
    const lowFps = Math.max(14, Math.round(avgFps * 0.86));
    const highFps = Math.round(avgFps * 1.14);
    const playability =
      avgFps >= 120 ? 'High-Refresh Competitive' : avgFps >= 60 ? 'Smooth 60+ FPS' : avgFps >= 40 ? 'Playable (Enable DLSS/FSR)' : 'Demanding (Lower Preset)';
    return {
      title: g.title,
      genre: g.type === 'esports' ? 'Esports' : 'AAA',
      estimatedRange: `${lowFps}–${highFps} FPS`,
      medianFps: avgFps,
      playability,
    };
  });

  return {
    cpuName: cpu.name,
    gpuName: gpu.name,
    resolution: input.resolution,
    quality: input.quality,
    games,
    uncertaintyDisclaimer:
      'Estimates reflect ±14% benchmark-derived ranges based on DEMO dataset indices without upscaling (DLSS/FSR). Real-world frame rates vary with driver updates, RAM timings, and in-game scenes.',
  };
}

export function calculateRamRecommendation(input: {
  usage: 'everyday' | 'gaming' | 'coding' | 'video-editing' | '3d-ai';
  multitasking: 'light' | 'moderate' | 'heavy';
  futureProofYears: number;
}) {
  const baseMap = { everyday: 8, gaming: 16, coding: 16, 'video-editing': 32, '3d-ai': 64 };
  let recommendedGb = baseMap[input.usage];
  if (input.multitasking === 'heavy' && recommendedGb < 32) recommendedGb *= 2;
  if (input.futureProofYears >= 4 && recommendedGb < 32 && input.usage !== 'everyday') recommendedGb = 32;

  const speedAdvice =
    recommendedGb >= 32
      ? 'DDR5-6000 CL30 (2x16GB) for AM5/LGA1700 DDR5, or DDR4-3200 CL16 (2x16GB) for budget DDR4 platforms.'
      : 'Dual-channel 2x8GB DDR4-3200 CL16 or 1x16GB DDR5-5200 (leaving 1 slot open for 32GB upgrade).';

  return {
    recommendedGb,
    minimumGb: Math.max(8, recommendedGb / 2),
    channelConfig: recommendedGb >= 32 ? '2x16GB (Dual Channel)' : '2x8GB (Dual Channel)',
    speedAdvice,
    explanation: `For ${input.usage.replace('-', ' ')} with ${input.multitasking} multitasking over ${input.futureProofYears} years, ${recommendedGb}GB prevents OS disk paging and micro-stutters.`,
  };
}

export function calculateStorageRecommendation(input: {
  aaaGamesCount: number;
  esportsGamesCount: number;
  video4kHours: number;
  photosRawGb: number;
  osAndAppsGb: number;
}) {
  const aaaGb = input.aaaGamesCount * 110;
  const esportsGb = input.esportsGamesCount * 40;
  const videoGb = input.video4kHours * 45;
  const rawTotalGb = aaaGb + esportsGb + videoGb + input.photosRawGb + input.osAndAppsGb;
  // Add 25% SSD wear-leveling & free-space headroom
  const recommendedTotalGb = Math.ceil((rawTotalGb * 1.25) / 500) * 500;

  let tierAdvice = '1TB NVMe PCIe Gen4 SSD';
  if (recommendedTotalGb > 2500) tierAdvice = '2TB NVMe Gen4 Primary SSD + 2TB SATA HDD Archive';
  else if (recommendedTotalGb > 1200) tierAdvice = '2TB NVMe PCIe Gen4 SSD (or Dual 1TB NVMe Drives)';
  else if (recommendedTotalGb <= 600) tierAdvice = '500GB–1TB NVMe PCIe Gen4 SSD (1TB strongly preferred for value)';

  return {
    estimatedUsedGb: rawTotalGb,
    recommendedCapacityGb: Math.max(500, recommendedTotalGb),
    tierAdvice,
    breakdown: { aaaGb, esportsGb, videoGb, photosRawGb: input.photosRawGb, osAndAppsGb: input.osAndAppsGb },
    explanation: 'Includes a 25% free-space buffer to preserve NVMe SSD sustained write performance and longevity.',
  };
}

export function calculateMonitorPpi(input: { widthPx: number; heightPx: number; diagonalInches: number }) {
  const diagonalPx = Math.sqrt(input.widthPx ** 2 + input.heightPx ** 2);
  const ppi = Number((diagonalPx / input.diagonalInches).toFixed(1));
  const dotPitchMm = Number((25.4 / ppi).toFixed(3));
  const retinaDistanceCm = Math.round((3438 / ppi) * 2.54);

  let sharpnessRating = 'Standard Sharpness';
  if (ppi >= 145) sharpnessRating = 'Retina / Ultra-Crisp Text (Ideal for Coding & 4K Editing)';
  else if (ppi >= 105) sharpnessRating = 'Sweet Spot (Sharp 1440p Native Scaling without Zoom)';
  else if (ppi >= 90) sharpnessRating = 'Balanced Everyday Clarity (24" 1080p standard)';
  else sharpnessRating = 'Visible Pixel Grid Up Close (Consider stepping up in resolution)';

  return {
    ppi,
    dotPitchMm,
    totalMegapixels: Number(((input.widthPx * input.heightPx) / 1_000_000).toFixed(2)),
    retinaDistanceCm,
    sharpnessRating,
  };
}

export function calculateSetupBudgetPlan(input: {
  totalBudgetInr: number;
  includeMonitor: boolean;
  includePeripherals: boolean;
  includeDeskChair: boolean;
  focus: 'gaming' | 'creator' | 'competitive';
}) {
  let pcPct = 1.0;
  let monPct = input.includeMonitor ? (input.focus === 'creator' ? 0.22 : 0.18) : 0;
  let periphPct = input.includePeripherals ? (input.focus === 'competitive' ? 0.12 : 0.08) : 0;
  let furniturePct = input.includeDeskChair ? 0.1 : 0;
  pcPct = Math.max(0.5, 1 - monPct - periphPct - furniturePct);

  const allocations = [
    { label: 'PC Tower / Laptop Core', sharePct: Math.round(pcPct * 100), amountInr: Math.round(input.totalBudgetInr * pcPct), notes: 'CPU, GPU, Motherboard, RAM, SSD, PSU, Cabinet' },
    ...(input.includeMonitor
      ? [{ label: 'Monitor / Display', sharePct: Math.round(monPct * 100), amountInr: Math.round(input.totalBudgetInr * monPct), notes: input.focus === 'creator' ? 'Prioritize 1440p/4K 95%+ DCI-P3 IPS' : 'Prioritize 144Hz–180Hz IPS' }]
      : []),
    ...(input.includePeripherals
      ? [{ label: 'Keyboard, Mouse & Audio', sharePct: Math.round(periphPct * 100), amountInr: Math.round(input.totalBudgetInr * periphPct), notes: 'Low-latency wireless mouse + mechanical keyboard' }]
      : []),
    ...(input.includeDeskChair
      ? [{ label: 'Ergonomic Desk, Chair & UPS', sharePct: Math.round(furniturePct * 100), amountInr: Math.round(input.totalBudgetInr * furniturePct), notes: 'Include a 1100VA UPS for Indian power cuts' }]
      : []),
  ];

  return {
    totalBudgetInr: input.totalBudgetInr,
    allocations,
    indianBuyerTip: 'Reserve ₹5,500–₹7,000 for a 1100VA Pure Sine Wave UPS if your area experiences frequent power fluctuations.',
  };
}

export async function runPcUpgradeAdvisor(input: {
  currentCpuTier: 'entry' | 'mid' | 'high';
  currentGpuTier: 'integrated' | 'entry' | 'mid' | 'high';
  currentRamGb: number;
  hasNvmeSsd: boolean;
  psuWatts: number;
  upgradeBudgetInr: number;
  goal: 'gaming-1080p' | 'gaming-1440p' | 'video-editing' | 'general-speed';
}) {
  const all = await getAllEnrichedProducts();
  const recommendations: Array<{
    priority: number;
    component: string;
    impact: string;
    estimatedCostInr: number;
    suggestedProduct: EnrichedProduct | null;
    reason: string;
  }> = [];

  let remaining = input.upgradeBudgetInr;

  if (!input.hasNvmeSsd && remaining >= 3200) {
    const ssd = all.find((p) => p.id === 'ssd-wd-sn580-1tb') ?? all.find((p) => p.categorySlug === 'ssds') ?? null;
    const cost = ssd?.bestPrice?.priceInr ?? 5590;
    recommendations.push({
      priority: 1,
      component: 'NVMe SSD Boot Drive',
      impact: 'Transformative Responsiveness',
      estimatedCostInr: cost,
      suggestedProduct: ssd,
      reason: 'Moving OS and active games from HDD/SATA to PCIe Gen4 NVMe delivers the largest day-one speed jump.',
    });
    remaining -= cost;
  }

  if (input.currentRamGb < 16 && remaining >= 3300) {
    const ram = all.find((p) => p.id === 'ram-gskill-16gb-ddr4-3200') ?? null;
    const cost = ram?.bestPrice?.priceInr ?? 3390;
    recommendations.push({
      priority: recommendations.length + 1,
      component: 'RAM Upgrade to 16GB+ Dual-Channel',
      impact: 'Eliminates Stutters & Multitasking Bottlenecks',
      estimatedCostInr: cost,
      suggestedProduct: ram,
      reason: `Upgrading from ${input.currentRamGb}GB to 16GB+ removes memory swapping in modern games and browsers.`,
    });
    remaining -= cost;
  }

  if ((input.goal === 'gaming-1080p' || input.goal === 'gaming-1440p') && input.currentGpuTier !== 'high' && remaining >= 20000) {
    const eligibleGpus = all
      .filter((p) => p.categorySlug === 'gpus' && (p.bestPrice?.priceInr ?? Infinity) <= remaining)
      .sort((a, b) => (b.benchmark?.gamingIndex ?? 0) - (a.benchmark?.gamingIndex ?? 0));
    const bestGpu = eligibleGpus[0] ?? null;
    if (bestGpu) {
      const needsPsu = (bestGpu.specs.recommendedPsuWatts ?? 550) > input.psuWatts;
      recommendations.push({
        priority: recommendations.length + 1,
        component: 'Graphics Card Upgrade',
        impact: 'Highest FPS Gain',
        estimatedCostInr: bestGpu.bestPrice?.priceInr ?? 0,
        suggestedProduct: bestGpu,
        reason: needsPsu
          ? `Biggest gaming leap within budget. Note: your ${input.psuWatts}W PSU is below the recommended ${bestGpu.specs.recommendedPsuWatts}W — plan a PSU upgrade alongside it.`
          : `Directly lifts frame rates for ${input.goal} while fitting inside your existing ${input.psuWatts}W power supply.`,
      });
      remaining -= bestGpu.bestPrice?.priceInr ?? 0;
    }
  }

  if ((input.goal === 'video-editing' || input.currentCpuTier === 'entry') && remaining >= 10000) {
    const eligibleCpus = all
      .filter((p) => p.categorySlug === 'cpus' && (p.bestPrice?.priceInr ?? Infinity) <= remaining)
      .sort((a, b) => (b.benchmark?.productivityIndex ?? 0) - (a.benchmark?.productivityIndex ?? 0));
    const bestCpu = eligibleCpus[0] ?? null;
    if (bestCpu) {
      recommendations.push({
        priority: recommendations.length + 1,
        component: 'Processor Upgrade',
        impact: 'Faster Exports & Higher 1% Low FPS',
        estimatedCostInr: bestCpu.bestPrice?.priceInr ?? 0,
        suggestedProduct: bestCpu,
        reason: `Verify your motherboard socket matches ${bestCpu.specs.socket} before purchasing.`,
      });
      remaining -= bestCpu.bestPrice?.priceInr ?? 0;
    }
  }

  return {
    upgradeBudgetInr: input.upgradeBudgetInr,
    estimatedSpendInr: input.upgradeBudgetInr - remaining,
    remainingBudgetInr: Math.max(0, remaining),
    recommendations,
    summary:
      recommendations.length > 0
        ? `Prioritized ${recommendations.length} highest-impact upgrade${recommendations.length > 1 ? 's' : ''} from verified INR catalog parts.`
        : 'Your current configuration is already balanced for this upgrade budget; consider saving toward a larger GPU or platform leap.',
  };
}
