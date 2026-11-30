import { z } from 'zod';

export type ProductCategorySlug =
  | 'laptops'
  | 'desktops'
  | 'smartphones'
  | 'tablets'
  | 'cpus'
  | 'gpus'
  | 'motherboards'
  | 'ram'
  | 'ssds'
  | 'hdds'
  | 'monitors'
  | 'psus'
  | 'cabinets'
  | 'coolers'
  | 'accessories';

export type AvailabilityStatus = 'in_stock' | 'limited_stock' | 'out_of_stock' | 'discontinued';

export interface ProductCategory {
  id: string;
  slug: ProductCategorySlug;
  name: string;
  group: 'devices' | 'components' | 'peripherals';
  description: string;
  defaultWeights: ScoringWeights;
}

export interface ScoringWeights {
  performance: number;
  usage: number;
  value: number;
  features: number;
  reliability: number;
}

export interface Retailer {
  id: string;
  name: string;
  domain: string;
  country: string;
  trusted: boolean;
}

export interface ProductPrice {
  id: string;
  productId: string;
  retailerId: string;
  priceInr: number;
  mrpInr?: number;
  verified: boolean;
  verifiedAt: string;
  availability: AvailabilityStatus;
}

export interface ProductLink {
  id: string;
  productId: string;
  retailerId: string;
  url: string;
  isAffiliate: boolean;
}

export interface ProductBenchmark {
  id: string;
  productId: string;
  singleCoreScore?: number;
  multiCoreScore?: number;
  gpuScore1080p?: number;
  gpuScore1440p?: number;
  gpuScore4k?: number;
  gamingIndex: number; // 0-100
  productivityIndex: number; // 0-100
  batteryIndex?: number; // 0-100
  displayIndex?: number; // 0-100
  sourceLabel: string;
}

export interface ProductSpecs {
  // Common
  cpu?: string;
  gpu?: string;
  ramGb?: number;
  ramType?: 'DDR4' | 'DDR5' | 'LPDDR5' | 'LPDDR5X' | 'Unified';
  storageGb?: number;
  storageType?: string;
  displaySizeInches?: number;
  resolution?: string;
  refreshRateHz?: number;
  panelType?: string;
  batteryWh?: number;
  batteryMah?: number;
  weightKg?: number;
  weightGrams?: number;
  upgradeability?: string;
  ports?: string;
  // CPU specific
  manufacturer?: string;
  socket?: string;
  cores?: number;
  threads?: number;
  baseClockGhz?: number;
  boostClockGhz?: number;
  tdpWatts?: number;
  integratedGraphics?: boolean;
  generation?: string;
  // GPU specific
  vramGb?: number;
  memoryType?: string;
  cardLengthMm?: number;
  recommendedPsuWatts?: number;
  powerConnectors?: string;
  // Motherboard specific
  chipset?: string;
  supportedSockets?: string[];
  supportedCpuGens?: string[];
  biosUpdateNote?: string;
  maxRamGb?: number;
  ramSlots?: number;
  formFactor?: 'ATX' | 'mATX' | 'ITX';
  m2Slots?: number;
  sataPorts?: number;
  // RAM specific
  speedMhz?: number;
  kitModules?: number;
  // Storage specific
  interface?: 'NVMe PCIe Gen4' | 'NVMe PCIe Gen3' | 'SATA III';
  readSpeedMbps?: number;
  // PSU specific
  wattage?: number;
  efficiencyRating?: string;
  modular?: 'Full' | 'Semi' | 'Non-Modular';
  atx3Support?: boolean;
  // Cabinet specific
  supportedFormFactors?: ('ATX' | 'mATX' | 'ITX')[];
  maxGpuLengthMm?: number;
  maxCoolerHeightMm?: number;
  includedFans?: number;
  // Cooler specific
  coolerType?: 'Air' | 'AIO Liquid';
  coolerHeightMm?: number;
  radiatorSizeMm?: number;
  maxTdpRating?: number;
  // Extra flexible specs
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface ProductRecord {
  id: string;
  slug: string;
  name: string;
  brand: string;
  categorySlug: ProductCategorySlug;
  imageUrl: string;
  shortSummary: string;
  usageTags: string[];
  pros: string[];
  cons: string[];
  verifiedRating: number | null;
  ratingCount: number;
  releaseYear: number;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EnrichedProduct extends ProductRecord {
  specs: ProductSpecs;
  benchmark: ProductBenchmark | null;
  bestPrice: {
    priceInr: number;
    mrpInr?: number;
    verified: boolean;
    verifiedAt: string;
    availability: AvailabilityStatus;
    retailerName: string;
    retailerUrl: string;
    retailerId: string;
  } | null;
  allPrices: Array<{
    retailerId: string;
    retailerName: string;
    priceInr: number;
    mrpInr?: number;
    verified: boolean;
    verifiedAt: string;
    availability: AvailabilityStatus;
    url: string;
  }>;
}

export interface StructuredRequirements {
  categorySlug: ProductCategorySlug;
  minBudgetInr?: number;
  maxBudgetInr?: number;
  usageTags: string[];
  preferredBrands: string[];
  performancePriority: 'balanced' | 'gaming' | 'productivity' | 'portability' | 'value' | 'display';
  minRamGb?: number;
  minStorageGb?: number;
  displayPreference?: string;
  additionalNotes?: string;
}

export type RecommendationTierLabel =
  | 'Best Overall'
  | 'Best Value for Money'
  | 'Best Performance'
  | 'Alternative Option';

export interface ScoreBreakdown {
  total: number;
  performance: number;
  usage: number;
  value: number;
  features: number;
  reliability: number;
}

export interface RecommendedProductItem {
  product: EnrichedProduct;
  tierLabel: RecommendationTierLabel;
  matchScore: number;
  scoreBreakdown: ScoreBreakdown;
  whyRecommended: string;
  pros: string[];
  cons: string[];
  tradeOffs: string;
  nearBudgetWarning?: string;
}

export interface RecommendationResponse {
  id: string;
  query: string;
  extractedRequirements: StructuredRequirements;
  weightsUsed: ScoringWeights;
  aiPowered: boolean;
  aiNote?: string;
  summary: string;
  limitations: string[];
  insufficientResults: boolean;
  items: RecommendedProductItem[];
  createdAt: string;
}

export type CompatibilitySeverity = 'compatible' | 'incompatible' | 'warning' | 'unknown';

export interface CompatibilityIssue {
  id: string;
  ruleName: string;
  severity: CompatibilitySeverity;
  components: string[];
  message: string;
  suggestion?: string;
}

export type PcSlotKey =
  | 'cpu'
  | 'gpu'
  | 'motherboard'
  | 'ram'
  | 'ssd'
  | 'hdd'
  | 'psu'
  | 'cabinet'
  | 'cooler';

export interface PcBuildValidationResult {
  overallStatus: CompatibilitySeverity;
  totalPriceInr: number;
  remainingBudgetInr: number;
  estimatedWattage: number;
  recommendedPsuWatts: number;
  issues: CompatibilityIssue[];
  estimatedGamingTier: string;
}

export interface PcBuildState {
  id?: string;
  name: string;
  budgetInr: number;
  primaryUsage: 'gaming' | 'workstation' | 'streaming' | 'balanced';
  targetResolution: '1080p' | '1440p' | '4k';
  slots: Partial<Record<PcSlotKey, EnrichedProduct | null>>;
  validation: PcBuildValidationResult;
  createdAt?: string;
}

export interface CompatibilityRule {
  id: string;
  code: string;
  name: string;
  categoryPair: string;
  severity: 'incompatible' | 'warning';
  description: string;
  active: boolean;
}

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  preferences: {
    defaultBudgetInr: number;
    preferredBrands: string[];
    primaryUsage: string;
    theme: 'dark' | 'light';
  };
  createdAt: string;
}

export interface ArticleRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  readMinutes: number;
  publishedAt: string;
  author: string;
  excerpt: string;
  content: string[];
  imageUrl: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

// --- Zod Validation Schemas ---

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

export const LoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const ResetPasswordSchema = z.object({
  email: z.string().trim().email(),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100),
});

export const RecommendationRequestSchema = z.object({
  query: z.string().trim().max(600).optional(),
  guided: z
    .object({
      categorySlug: z.string().optional(),
      minBudgetInr: z.number().nonnegative().optional(),
      maxBudgetInr: z.number().positive().optional(),
      usageTags: z.array(z.string()).optional(),
      preferredBrands: z.array(z.string()).optional(),
      performancePriority: z
        .enum(['balanced', 'gaming', 'productivity', 'portability', 'value', 'display'])
        .optional(),
      displayPreference: z.string().max(120).optional(),
      additionalNotes: z.string().max(400).optional(),
    })
    .optional(),
});

export const PcBuildGenerateSchema = z.object({
  budgetInr: z.number().min(25000, 'Minimum PC build budget is ₹25,000').max(1000000),
  primaryUsage: z.enum(['gaming', 'workstation', 'streaming', 'balanced']).default('gaming'),
  targetResolution: z.enum(['1080p', '1440p', '4k']).default('1080p'),
  cpuBrand: z.enum(['any', 'AMD', 'Intel']).default('any'),
  gpuBrand: z.enum(['any', 'NVIDIA', 'AMD']).default('any'),
  existingSlots: z.record(z.string(), z.string().nullable()).optional(),
});

export const PcBuildValidateSchema = z.object({
  budgetInr: z.number().min(0).max(2000000).default(80000),
  slots: z.record(z.string(), z.string().nullable()),
});

export const CompareRequestSchema = z.object({
  productIds: z.array(z.string().min(1)).min(2, 'Select at least 2 products').max(4, 'Compare up to 4 products'),
  usageFocus: z.enum(['balanced', 'gaming', 'productivity', 'portability', 'value']).default('balanced'),
});

export const AdminProductCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  brand: z.string().trim().min(1).max(60),
  categorySlug: z.enum([
    'laptops',
    'desktops',
    'smartphones',
    'tablets',
    'cpus',
    'gpus',
    'motherboards',
    'ram',
    'ssds',
    'hdds',
    'monitors',
    'psus',
    'cabinets',
    'coolers',
    'accessories',
  ]),
  priceInr: z.number().positive().max(2500000),
  mrpInr: z.number().positive().optional(),
  retailerId: z.string().default('ret-amazon'),
  retailerUrl: z.string().url().optional(),
  availability: z.enum(['in_stock', 'limited_stock', 'out_of_stock', 'discontinued']).default('in_stock'),
  verified: z.boolean().default(true),
  shortSummary: z.string().trim().min(5).max(320),
  usageTags: z.array(z.string()).default([]),
  pros: z.array(z.string()).default([]),
  cons: z.array(z.string()).default([]),
  specs: z.record(z.string(), z.any()).default({}),
  gamingIndex: z.number().min(0).max(100).default(70),
  productivityIndex: z.number().min(0).max(100).default(70),
});
