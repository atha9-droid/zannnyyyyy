import type {
  CompatibilityIssue,
  CompatibilitySeverity,
  EnrichedProduct,
  PcBuildState,
  PcBuildValidationResult,
  PcSlotKey,
} from '../../shared/types.ts';
import { getAllEnrichedProducts } from '../../db/repository.ts';

export function validatePcBuild(
  slots: Partial<Record<PcSlotKey, EnrichedProduct | null>>,
  budgetInr: number
): PcBuildValidationResult {
  const issues: CompatibilityIssue[] = [];
  const cpu = slots.cpu ?? null;
  const gpu = slots.gpu ?? null;
  const mobo = slots.motherboard ?? null;
  const ram = slots.ram ?? null;
  const ssd = slots.ssd ?? null;
  const hdd = slots.hdd ?? null;
  const psu = slots.psu ?? null;
  const cabinet = slots.cabinet ?? null;
  const cooler = slots.cooler ?? null;

  const selectedList = [cpu, gpu, mobo, ram, ssd, hdd, psu, cabinet, cooler].filter(Boolean) as EnrichedProduct[];
  const totalPriceInr = selectedList.reduce((acc, item) => acc + (item.bestPrice?.priceInr ?? 0), 0);
  const remainingBudgetInr = budgetInr - totalPriceInr;

  // Estimate wattage
  const cpuWatts = cpu?.specs.tdpWatts ?? 65;
  const gpuWatts = gpu?.specs.tdpWatts ?? 0;
  const baseSystemWatts = 75 + (ssd ? 8 : 0) + (hdd ? 12 : 0) + (cooler?.specs.coolerType === 'AIO Liquid' ? 18 : 6);
  const estimatedWattage = Math.round(cpuWatts + gpuWatts + baseSystemWatts);
  const recommendedPsuWatts = Math.max(
    gpu?.specs.recommendedPsuWatts ?? 450,
    Math.ceil((estimatedWattage * 1.38) / 50) * 50
  );

  // Rule 1: CPU ↔ Motherboard Socket
  if (cpu && mobo) {
    const cpuSocket = cpu.specs.socket;
    const moboSocket = mobo.specs.socket;
    if (!cpuSocket || !moboSocket) {
      issues.push({
        id: 'socket-unknown',
        ruleName: 'CPU & Motherboard Socket',
        severity: 'unknown',
        components: [cpu.name, mobo.name],
        message: 'Socket specification missing for one component; verify physical socket before purchase.',
      });
    } else if (cpuSocket !== moboSocket) {
      issues.push({
        id: 'socket-mismatch',
        ruleName: 'CPU & Motherboard Socket',
        severity: 'incompatible',
        components: [cpu.name, mobo.name],
        message: `Confirmed incompatibility: ${cpu.name} uses socket ${cpuSocket}, but ${mobo.name} has socket ${moboSocket}.`,
        suggestion: `Switch to a ${cpuSocket} motherboard or select a ${moboSocket} processor.`,
      });
    } else {
      // Rule 2: Chipset & BIOS check
      if (cpu.specs.generation && mobo.specs.supportedCpuGens && !mobo.specs.supportedCpuGens.includes(cpu.specs.generation)) {
        issues.push({
          id: 'chipset-gen-mismatch',
          ruleName: 'Chipset Generation Support',
          severity: 'incompatible',
          components: [cpu.name, mobo.name],
          message: `${mobo.specs.chipset} motherboard does not list official support for ${cpu.specs.generation}.`,
        });
      } else if (mobo.specs.biosUpdateNote && /may require BIOS update/i.test(mobo.specs.biosUpdateNote)) {
        issues.push({
          id: 'bios-warning',
          ruleName: 'BIOS Version Check',
          severity: 'warning',
          components: [cpu.name, mobo.name],
          message: `Potential issue: ${mobo.specs.biosUpdateNote}`,
          suggestion: 'Confirm with retailer that the board ships with an updated BIOS or choose a B550/B650/B760 board.',
        });
      }
    }
  }

  // Rule 3: RAM Type & Capacity vs Motherboard
  if (ram && mobo) {
    if (!ram.specs.ramType || !mobo.specs.ramType) {
      issues.push({
        id: 'ram-unknown',
        ruleName: 'Memory Type Support',
        severity: 'unknown',
        components: [ram.name, mobo.name],
        message: 'Memory generation metadata incomplete; verify DDR4 vs DDR5 compatibility.',
      });
    } else if (ram.specs.ramType !== mobo.specs.ramType) {
      issues.push({
        id: 'ram-type-mismatch',
        ruleName: 'Memory Type Support',
        severity: 'incompatible',
        components: [ram.name, mobo.name],
        message: `Confirmed incompatibility: ${ram.name} is ${ram.specs.ramType}, while ${mobo.name} requires ${mobo.specs.ramType}.`,
        suggestion: `Replace RAM with a ${mobo.specs.ramType} kit.`,
      });
    }
    if (ram.specs.ramGb && mobo.specs.maxRamGb && ram.specs.ramGb > mobo.specs.maxRamGb) {
      issues.push({
        id: 'ram-capacity-exceed',
        ruleName: 'Max RAM Capacity',
        severity: 'incompatible',
        components: [ram.name, mobo.name],
        message: `Selected RAM (${ram.specs.ramGb}GB) exceeds motherboard limit (${mobo.specs.maxRamGb}GB).`,
      });
    }
    if (ram.specs.kitModules && mobo.specs.ramSlots && ram.specs.kitModules > mobo.specs.ramSlots) {
      issues.push({
        id: 'ram-slots-exceed',
        ruleName: 'Motherboard DIMM Slots',
        severity: 'incompatible',
        components: [ram.name, mobo.name],
        message: `RAM kit requires ${ram.specs.kitModules} DIMM slots, but motherboard only has ${mobo.specs.ramSlots}.`,
      });
    }
  }

  // Rule 4: GPU Length vs Cabinet Clearance
  if (gpu && cabinet) {
    if (gpu.specs.cardLengthMm == null || cabinet.specs.maxGpuLengthMm == null) {
      issues.push({
        id: 'gpu-clearance-unknown',
        ruleName: 'GPU Physical Clearance',
        severity: 'unknown',
        components: [gpu.name, cabinet.name],
        message: 'Physical length measurements are incomplete for GPU or cabinet; verify case clearance manually.',
      });
    } else if (gpu.specs.cardLengthMm > cabinet.specs.maxGpuLengthMm) {
      issues.push({
        id: 'gpu-too-long',
        ruleName: 'GPU Physical Clearance',
        severity: 'incompatible',
        components: [gpu.name, cabinet.name],
        message: `Confirmed clearance conflict: GPU length is ${gpu.specs.cardLengthMm}mm, exceeding ${cabinet.name} max clearance of ${cabinet.specs.maxGpuLengthMm}mm.`,
        suggestion: 'Choose a mid-tower cabinet with ≥370mm GPU clearance (e.g., Deepcool CC560 V2 or Lian Li Lancool 216).',
      });
    } else if (cabinet.specs.maxGpuLengthMm - gpu.specs.cardLengthMm < 12) {
      issues.push({
        id: 'gpu-tight-fit',
        ruleName: 'GPU Physical Clearance',
        severity: 'warning',
        components: [gpu.name, cabinet.name],
        message: `Tight GPU fit: only ${cabinet.specs.maxGpuLengthMm - gpu.specs.cardLengthMm}mm clearance left (may restrict front radiator installation).`,
      });
    }
  }

  // Rule 5: PSU Wattage & Connectors
  if (psu) {
    const psuW = psu.specs.wattage ?? 0;
    if (psuW < estimatedWattage) {
      issues.push({
        id: 'psu-insufficient',
        ruleName: 'PSU Wattage',
        severity: 'incompatible',
        components: [psu.name],
        message: `Confirmed power deficit: ${psuW}W PSU is below estimated peak load (${estimatedWattage}W). Recommended: ≥${recommendedPsuWatts}W.`,
        suggestion: `Upgrade to at least a ${recommendedPsuWatts}W 80+ Bronze/Gold power supply.`,
      });
    } else if (psuW < recommendedPsuWatts) {
      issues.push({
        id: 'psu-tight-headroom',
        ruleName: 'PSU Headroom',
        severity: 'warning',
        components: [psu.name],
        message: `Tight PSU headroom: ${psuW}W meets load (${estimatedWattage}W) but is under recommended ${recommendedPsuWatts}W for transient spikes.`,
        suggestion: `Consider a ${recommendedPsuWatts}W unit for quieter operation and future GPU upgrades.`,
      });
    }
    if (gpu?.specs.powerConnectors?.includes('12VHPWR') && !psu.specs.atx3Support) {
      issues.push({
        id: 'psu-12vhpwr-note',
        ruleName: 'GPU Power Connector',
        severity: 'warning',
        components: [gpu.name, psu.name],
        message: `${gpu.name} uses a 16-pin 12VHPWR connector; this non-ATX 3.0 PSU will require the included dual 8-pin adapter.`,
      });
    }
  }

  // Rule 6: Motherboard Form Factor vs Cabinet
  if (mobo && cabinet) {
    if (!mobo.specs.formFactor || !cabinet.specs.supportedFormFactors) {
      issues.push({
        id: 'formfactor-unknown',
        ruleName: 'Motherboard Form Factor',
        severity: 'unknown',
        components: [mobo.name, cabinet.name],
        message: 'Form factor support data unavailable; confirm chassis fits your motherboard.',
      });
    } else if (!cabinet.specs.supportedFormFactors.includes(mobo.specs.formFactor)) {
      issues.push({
        id: 'formfactor-mismatch',
        ruleName: 'Motherboard Form Factor',
        severity: 'incompatible',
        components: [mobo.name, cabinet.name],
        message: `Confirmed incompatibility: ${mobo.name} is ${mobo.specs.formFactor}, which does not fit inside ${cabinet.name} (supports ${cabinet.specs.supportedFormFactors.join('/')}).`,
        suggestion: 'Switch to an ATX mid-tower cabinet or pick an mATX motherboard.',
      });
    }
  }

  // Rule 7: CPU Cooler Socket, Clearance & TDP
  if (cooler) {
    if (cpu?.specs.socket && cooler.specs.supportedSockets && !cooler.specs.supportedSockets.includes(cpu.specs.socket)) {
      issues.push({
        id: 'cooler-socket-mismatch',
        ruleName: 'CPU Cooler Socket',
        severity: 'incompatible',
        components: [cooler.name, cpu.name],
        message: `Cooler does not list mounting support for ${cpu.specs.socket}.`,
      });
    }
    if (
      cooler.specs.coolerType === 'Air' &&
      cooler.specs.coolerHeightMm != null &&
      cabinet?.specs.maxCoolerHeightMm != null &&
      cooler.specs.coolerHeightMm > cabinet.specs.maxCoolerHeightMm
    ) {
      issues.push({
        id: 'cooler-height-conflict',
        ruleName: 'Cooler Height Clearance',
        severity: 'incompatible',
        components: [cooler.name, cabinet.name],
        message: `Confirmed clearance conflict: ${cooler.name} is ${cooler.specs.coolerHeightMm}mm tall, exceeding ${cabinet.name} limit of ${cabinet.specs.maxCoolerHeightMm}mm.`,
        suggestion: 'Pick a shorter ≤150mm tower cooler, a 240mm AIO, or a wider cabinet.',
      });
    }
    if (cpu?.specs.tdpWatts && cooler.specs.maxTdpRating && cpu.specs.tdpWatts > cooler.specs.maxTdpRating) {
      issues.push({
        id: 'cooler-tdp-warning',
        ruleName: 'Thermal Capacity',
        severity: 'warning',
        components: [cooler.name, cpu.name],
        message: `${cpu.name} peak power (${cpu.specs.tdpWatts}W) exceeds cooler's ${cooler.specs.maxTdpRating}W rating; heavy loads may throttle.`,
        suggestion: 'Upgrade to a dual-tower air cooler or 240mm AIO liquid cooler.',
      });
    }
  } else if (cpu && (cpu.specs.tdpWatts ?? 65) >= 105) {
    issues.push({
      id: 'missing-cooler-high-tdp',
      ruleName: 'CPU Cooling Required',
      severity: 'warning',
      components: [cpu.name],
      message: `${cpu.name} (${cpu.specs.tdpWatts}W TDP) does not include a stock box cooler — add a dedicated tower or AIO cooler.`,
    });
  }

  // Rule 8: Storage interface & slots
  if (ssd && mobo) {
    if (ssd.specs.interface?.includes('NVMe') && (mobo.specs.m2Slots ?? 0) < 1) {
      issues.push({
        id: 'ssd-m2-missing',
        ruleName: 'M.2 Storage Slot',
        severity: 'incompatible',
        components: [ssd.name, mobo.name],
        message: 'Motherboard has no available M.2 NVMe slot for the selected SSD.',
      });
    }
  }
  if (hdd && mobo && (mobo.specs.sataPorts ?? 0) < 1) {
    issues.push({
      id: 'hdd-sata-missing',
      ruleName: 'SATA Storage Port',
      severity: 'incompatible',
      components: [hdd.name, mobo.name],
      message: 'Motherboard has no SATA ports for the selected HDD.',
    });
  }

  // Rule 9: Display output check if no GPU and CPU has no iGPU
  if (cpu && !gpu && cpu.specs.integratedGraphics === false) {
    issues.push({
      id: 'no-display-output',
      ruleName: 'Display Output Check',
      severity: 'incompatible',
      components: [cpu.name],
      message: `${cpu.name} has no integrated graphics and no discrete GPU is selected — this system will not output video.`,
      suggestion: 'Add a discrete graphics card or switch to a processor with integrated graphics.',
    });
  }

  let overallStatus: CompatibilitySeverity = 'compatible';
  if (issues.some((i) => i.severity === 'incompatible')) overallStatus = 'incompatible';
  else if (issues.some((i) => i.severity === 'warning')) overallStatus = 'warning';
  else if (issues.some((i) => i.severity === 'unknown')) overallStatus = 'unknown';

  // Estimate gaming tier
  const gpuScore = gpu?.benchmark?.gpuScore1440p ?? 0;
  let estimatedGamingTier = 'Office / Productivity Rig';
  if (gpuScore >= 90) estimatedGamingTier = '1440p Ultra / Entry 4K High';
  else if (gpuScore >= 75) estimatedGamingTier = '1440p High / 1080p Ultra High-FPS';
  else if (gpuScore >= 55) estimatedGamingTier = '1080p Ultra / Competitive Esports';
  else if (gpu) estimatedGamingTier = '1080p Medium–High Gaming';

  return {
    overallStatus,
    totalPriceInr,
    remainingBudgetInr,
    estimatedWattage,
    recommendedPsuWatts,
    issues,
    estimatedGamingTier,
  };
}

export interface GenerateBuildInput {
  budgetInr: number;
  primaryUsage: 'gaming' | 'workstation' | 'streaming' | 'balanced';
  targetResolution: '1080p' | '1440p' | '4k';
  cpuBrand: 'any' | 'AMD' | 'Intel';
  gpuBrand: 'any' | 'NVIDIA' | 'AMD';
  existingSlots?: Record<string, string | null>;
}

export async function generatePcBuild(input: GenerateBuildInput): Promise<PcBuildState> {
  const allProducts = await getAllEnrichedProducts();
  const all = allProducts.filter((p) => p.bestPrice && p.bestPrice.availability !== 'out_of_stock');
  const productMap = new Map(allProducts.map((p) => [p.id, p]));

  const byCat = (slug: string) =>
    all
      .filter((p) => p.categorySlug === slug)
      .sort((a, b) => (a.bestPrice?.priceInr ?? 0) - (b.bestPrice?.priceInr ?? 0));

  const cpus = byCat('cpus').filter((c) => input.cpuBrand === 'any' || c.brand.toLowerCase() === input.cpuBrand.toLowerCase());
  const gpus = byCat('gpus').filter((g) => input.gpuBrand === 'any' || g.brand.toLowerCase() === input.gpuBrand.toLowerCase());
  const mobos = byCat('motherboards');
  const rams = byCat('ram');
  const ssds = byCat('ssds');
  const hdds = byCat('hdds');
  const psus = byCat('psus');
  const cabinets = byCat('cabinets');
  const coolers = byCat('coolers');

  const pickByBudget = (list: EnrichedProduct[], targetPrice: number, scoreField: 'gamingIndex' | 'productivityIndex') => {
    const within = list.filter((p) => (p.bestPrice?.priceInr ?? 0) <= targetPrice);
    if (within.length > 0) {
      return [...within].sort((a, b) => (b.benchmark?.[scoreField] ?? 0) - (a.benchmark?.[scoreField] ?? 0))[0];
    }
    return list[0] ?? null;
  };

  const scoreKey = input.primaryUsage === 'workstation' ? 'productivityIndex' : 'gamingIndex';

  // Target budget shares
  const gpuShare =
    input.primaryUsage === 'workstation'
      ? 0.32
      : input.targetResolution === '4k'
      ? 0.48
      : input.targetResolution === '1440p'
      ? 0.44
      : 0.4;
  const cpuShare = input.primaryUsage === 'workstation' ? 0.25 : 0.18;

  const locked = (slot: PcSlotKey): EnrichedProduct | null => {
    const id = input.existingSlots?.[slot];
    return id ? productMap.get(id) ?? null : null;
  };

  // 1. Choose GPU first (dominant budget driver for gaming)
  const gpu = locked('gpu') ?? pickByBudget(gpus.length ? gpus : byCat('gpus'), input.budgetInr * gpuShare, scoreKey);

  // 2. Choose CPU
  const cpu = locked('cpu') ?? pickByBudget(cpus.length ? cpus : byCat('cpus'), input.budgetInr * cpuShare, scoreKey);

  // 3. Choose compatible Motherboard matching CPU socket
  const compatMobos = cpu?.specs.socket
    ? mobos.filter((m) => m.specs.socket === cpu.specs.socket)
    : mobos;
  const mobo =
    locked('motherboard') ??
    pickByBudget(compatMobos.length ? compatMobos : mobos, input.budgetInr * 0.15, scoreKey);

  // 4. Choose compatible RAM matching Motherboard DDR type
  const compatRams = mobo?.specs.ramType
    ? rams.filter((r) => r.specs.ramType === mobo.specs.ramType)
    : rams;
  const ramTarget = input.budgetInr >= 100000 || input.primaryUsage === 'workstation' ? input.budgetInr * 0.1 : input.budgetInr * 0.065;
  const ram = locked('ram') ?? pickByBudget(compatRams.length ? compatRams : rams, ramTarget, scoreKey);

  // 5. Choose SSD
  const ssdTarget = input.budgetInr >= 130000 ? 17000 : input.budgetInr >= 58000 ? 6000 : 3500;
  const ssd = locked('ssd') ?? pickByBudget(ssds, ssdTarget, scoreKey);

  // 6. Optional HDD for workstation/high-budget builds
  const hdd =
    locked('hdd') ??
    (input.primaryUsage === 'workstation' && input.budgetInr >= 110000 ? hdds[0] ?? null : null);

  // 7. Choose PSU covering estimated wattage
  const estWatts = (cpu?.specs.tdpWatts ?? 65) + (gpu?.specs.tdpWatts ?? 130) + 90;
  const neededPsu = Math.max(gpu?.specs.recommendedPsuWatts ?? 550, Math.ceil((estWatts * 1.38) / 50) * 50);
  const compatPsus = psus.filter((p) => (p.specs.wattage ?? 0) >= neededPsu);
  const psu =
    locked('psu') ??
    (compatPsus.length > 0 ? compatPsus[0] : psus[psus.length - 1] ?? null);

  // 8. Choose Cooler (required for high-TDP or mid/high budget)
  const cpuTdp = cpu?.specs.tdpWatts ?? 65;
  const compatCoolers = coolers.filter((c) => {
    const socketOk = !cpu?.specs.socket || !c.specs.supportedSockets || c.specs.supportedSockets.includes(cpu.specs.socket);
    const tdpOk = (c.specs.maxTdpRating ?? 150) >= cpuTdp;
    return socketOk && tdpOk;
  });
  const cooler =
    locked('cooler') ??
    (cpuTdp >= 100 || input.budgetInr >= 68000
      ? compatCoolers[0] ?? coolers[0] ?? null
      : null);

  // 9. Choose Cabinet that fits Motherboard form factor, GPU length, and Cooler height
  const compatCabinets = cabinets.filter((cab) => {
    const ffOk = !mobo?.specs.formFactor || !cab.specs.supportedFormFactors || cab.specs.supportedFormFactors.includes(mobo.specs.formFactor);
    const gpuOk = !gpu?.specs.cardLengthMm || !cab.specs.maxGpuLengthMm || cab.specs.maxGpuLengthMm >= gpu.specs.cardLengthMm;
    const coolerOk =
      !cooler ||
      cooler.specs.coolerType !== 'Air' ||
      !cooler.specs.coolerHeightMm ||
      !cab.specs.maxCoolerHeightMm ||
      cab.specs.maxCoolerHeightMm >= cooler.specs.coolerHeightMm;
    return ffOk && gpuOk && coolerOk;
  });
  const cabinet =
    locked('cabinet') ??
    pickByBudget(compatCabinets.length ? compatCabinets : cabinets, input.budgetInr >= 115000 ? 8500 : 4500, scoreKey);

  const slots: Partial<Record<PcSlotKey, EnrichedProduct | null>> = {
    cpu,
    gpu,
    motherboard: mobo,
    ram,
    ssd,
    hdd,
    psu,
    cabinet,
    cooler,
  };

  // Budget trim pass: if total exceeds budget and non-locked parts can step down safely without breaking compatibility
  let validation = validatePcBuild(slots, input.budgetInr);
  if (validation.totalPriceInr > input.budgetInr && !locked('gpu')) {
    const cheaperGpus = (gpus.length ? gpus : byCat('gpus'))
      .filter((g) => (g.bestPrice?.priceInr ?? 0) < (slots.gpu?.bestPrice?.priceInr ?? Infinity))
      .sort((a, b) => (b.bestPrice?.priceInr ?? 0) - (a.bestPrice?.priceInr ?? 0));
    for (const candidateGpu of cheaperGpus) {
      const testSlots = { ...slots, gpu: candidateGpu };
      const testVal = validatePcBuild(testSlots, input.budgetInr);
      if (testVal.overallStatus !== 'incompatible') {
        slots.gpu = candidateGpu;
        validation = testVal;
        if (validation.totalPriceInr <= input.budgetInr) break;
      }
    }
  }

  return {
    name: `${input.targetResolution.toUpperCase()} ${input.primaryUsage.charAt(0).toUpperCase() + input.primaryUsage.slice(1)} Build (₹${input.budgetInr.toLocaleString('en-IN')})`,
    budgetInr: input.budgetInr,
    primaryUsage: input.primaryUsage,
    targetResolution: input.targetResolution,
    slots,
    validation,
  };
}
