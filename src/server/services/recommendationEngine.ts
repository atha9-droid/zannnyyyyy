import crypto from 'crypto';
import type {
  EnrichedProduct,
  ProductCategorySlug,
  RecommendationResponse,
  RecommendationTierLabel,
  RecommendedProductItem,
  ScoreBreakdown,
  ScoringWeights,
  StructuredRequirements,
} from '../../shared/types.ts';
import {
  getAllEnrichedProducts,
  getCategories,
  saveRecommendationRecord,
} from '../../db/repository.ts';
import { extractStructuredRequirements, generateGroundedExplanations } from '../ai/gemini.ts';

function computeProductScore(
  product: EnrichedProduct,
  req: StructuredRequirements,
  weights: ScoringWeights,
  categoryMedianPrice: number
): ScoreBreakdown {
  const bm = product.benchmark;
  const price = product.bestPrice?.priceInr ?? categoryMedianPrice;

  // 1. Performance suitability (0-100)
  let perfRaw = 70;
  if (bm) {
    if (req.performancePriority === 'gaming') {
      perfRaw = bm.gamingIndex;
      if (req.usageTags.includes('1440p') && bm.gpuScore1440p != null) {
        perfRaw = bm.gpuScore1440p * 0.7 + bm.gamingIndex * 0.3;
      } else if (req.usageTags.includes('4k') && bm.gpuScore4k != null) {
        perfRaw = bm.gpuScore4k * 0.75 + bm.gamingIndex * 0.25;
      }
    } else if (req.performancePriority === 'productivity') {
      perfRaw = bm.productivityIndex;
    } else if (req.performancePriority === 'portability') {
      perfRaw = (bm.batteryIndex ?? 70) * 0.5 + bm.productivityIndex * 0.5;
    } else if (req.performancePriority === 'display') {
      perfRaw = (bm.displayIndex ?? 75) * 0.6 + bm.productivityIndex * 0.4;
    } else {
      perfRaw = bm.gamingIndex * 0.5 + bm.productivityIndex * 0.5;
    }
  }

  // 2. Usage suitability (0-100)
  let usageRaw = 60;
  if (req.usageTags.length > 0) {
    const matches = req.usageTags.filter((tag) =>
      product.usageTags.some((pt) => pt.toLowerCase().includes(tag.toLowerCase()) || tag.toLowerCase().includes(pt.toLowerCase()))
    ).length;
    usageRaw = 45 + Math.round((matches / req.usageTags.length) * 55);
  }
  if (req.preferredBrands.length > 0) {
    const brandMatch = req.preferredBrands.some((b) => b.toLowerCase() === product.brand.toLowerCase());
    usageRaw = Math.min(100, usageRaw + (brandMatch ? 12 : -10));
  }

  // 3. Value for money (0-100): performance per rupee relative to budget/category median
  const referenceBudget = req.maxBudgetInr && req.maxBudgetInr > 0 ? req.maxBudgetInr : categoryMedianPrice;
  const priceRatio = referenceBudget > 0 ? price / referenceBudget : 1;
  let valueRaw = Math.min(100, Math.max(25, Math.round(perfRaw * (1.15 - Math.min(0.65, priceRatio * 0.35)))));
  if (req.maxBudgetInr && price <= req.maxBudgetInr * 0.92) {
    valueRaw = Math.min(100, valueRaw + 6);
  }

  // 4. Feature suitability (0-100)
  let featuresRaw = 72;
  if (product.specs.ramGb && product.specs.ramGb >= 16) featuresRaw += 8;
  if (product.specs.ramGb && product.specs.ramGb >= 24) featuresRaw += 5;
  if (product.specs.refreshRateHz && product.specs.refreshRateHz >= 120) featuresRaw += 6;
  if (product.specs.panelType && /oled|100% srgb|dci-p3/i.test(product.specs.panelType)) featuresRaw += 7;
  if (req.displayPreference && product.specs.panelType && product.specs.panelType.toLowerCase().includes(req.displayPreference.toLowerCase())) {
    featuresRaw += 10;
  }
  if (product.specs.vramGb && product.specs.vramGb >= 12) featuresRaw += 8;
  featuresRaw = Math.min(100, featuresRaw);

  // 5. Reliability of available data (0-100)
  let reliabilityRaw = 50;
  if (product.bestPrice) {
    reliabilityRaw += product.bestPrice.verified ? 25 : 8;
    if (product.bestPrice.availability === 'in_stock') reliabilityRaw += 12;
    else if (product.bestPrice.availability === 'limited_stock') reliabilityRaw += 6;
  }
  if (product.verifiedRating != null) {
    reliabilityRaw += Math.round((product.verifiedRating / 5) * 13);
  }
  reliabilityRaw = Math.min(100, reliabilityRaw);

  const total = Math.round(
    perfRaw * weights.performance +
      usageRaw * weights.usage +
      valueRaw * weights.value +
      featuresRaw * weights.features +
      reliabilityRaw * weights.reliability
  );

  return {
    total: Math.min(99, Math.max(15, total)),
    performance: Math.round(perfRaw),
    usage: Math.round(usageRaw),
    value: Math.round(valueRaw),
    features: Math.round(featuresRaw),
    reliability: Math.round(reliabilityRaw),
  };
}

function assignConditionalTiers(
  ranked: Array<{ product: EnrichedProduct; breakdown: ScoreBreakdown; nearBudgetWarning?: string }>
): Array<{ product: EnrichedProduct; breakdown: ScoreBreakdown; tierLabel: RecommendationTierLabel; nearBudgetWarning?: string }> {
  if (ranked.length === 0) return [];

  const assigned = new Map<string, RecommendationTierLabel>();
  // Best Overall: top total score ONLY if total >= 65 and not over budget
  const inBudgetTop = ranked.find((r) => !r.nearBudgetWarning && r.breakdown.total >= 65);
  if (inBudgetTop) {
    assigned.set(inBudgetTop.product.id, 'Best Overall');
  }

  // Best Performance: highest performance score among remaining if performance >= 70
  const remainingForPerf = ranked.filter((r) => !assigned.has(r.product.id));
  const bestPerf = [...remainingForPerf].sort((a, b) => b.breakdown.performance - a.breakdown.performance)[0];
  if (bestPerf && bestPerf.breakdown.performance >= 70) {
    assigned.set(bestPerf.product.id, 'Best Performance');
  }

  // Best Value for Money: highest value score among remaining if value >= 65
  const remainingForVal = ranked.filter((r) => !assigned.has(r.product.id));
  const bestVal = [...remainingForVal].sort((a, b) => b.breakdown.value - a.breakdown.value)[0];
  if (bestVal && bestVal.breakdown.value >= 65) {
    assigned.set(bestVal.product.id, 'Best Value for Money');
  }

  return ranked.map((r) => ({
    ...r,
    tierLabel: assigned.get(r.product.id) ?? 'Alternative Option',
  }));
}

export interface RunRecommendationInput {
  query?: string;
  guided?: {
    categorySlug?: string;
    minBudgetInr?: number;
    maxBudgetInr?: number;
    usageTags?: string[];
    preferredBrands?: string[];
    performancePriority?: StructuredRequirements['performancePriority'];
    displayPreference?: string;
    additionalNotes?: string;
  };
  userId?: string | null;
}

export async function runHybridRecommendation(input: RunRecommendationInput): Promise<RecommendationResponse> {
  const queryText = (input.query ?? '').trim();

  // Step 1 & 2: Extract structured requirements via AI (or merge with guided form)
  let requirements: StructuredRequirements;
  let aiPowered = false;
  let aiNote: string | undefined;

  if (queryText.length > 0) {
    const extracted = await extractStructuredRequirements(queryText);
    requirements = extracted.requirements;
    aiPowered = extracted.usedAi;
    aiNote = extracted.aiError;
  } else {
    requirements = {
      categorySlug: ((input.guided?.categorySlug as ProductCategorySlug) || 'laptops'),
      minBudgetInr: input.guided?.minBudgetInr,
      maxBudgetInr: input.guided?.maxBudgetInr,
      usageTags: input.guided?.usageTags?.length ? input.guided.usageTags : ['everyday'],
      preferredBrands: input.guided?.preferredBrands ?? [],
      performancePriority: input.guided?.performancePriority ?? 'balanced',
      displayPreference: input.guided?.displayPreference,
      additionalNotes: input.guided?.additionalNotes,
    };
  }

  // Overlay explicit guided form constraints if provided alongside natural-language query
  if (input.guided) {
    if (input.guided.categorySlug) requirements.categorySlug = input.guided.categorySlug as ProductCategorySlug;
    if (input.guided.minBudgetInr != null) requirements.minBudgetInr = input.guided.minBudgetInr;
    if (input.guided.maxBudgetInr != null) requirements.maxBudgetInr = input.guided.maxBudgetInr;
    if (input.guided.usageTags?.length) requirements.usageTags = input.guided.usageTags;
    if (input.guided.preferredBrands?.length) requirements.preferredBrands = input.guided.preferredBrands;
    if (input.guided.performancePriority) requirements.performancePriority = input.guided.performancePriority;
    if (input.guided.displayPreference) requirements.displayPreference = input.guided.displayPreference;
    if (input.guided.additionalNotes) requirements.additionalNotes = input.guided.additionalNotes;
  }

  // Step 4: Query real product database for category
  const [allProducts, allCategories] = await Promise.all([getAllEnrichedProducts(), getCategories()]);
  const categoryObj = allCategories.find((c) => c.slug === requirements.categorySlug);
  const weights: ScoringWeights = categoryObj?.defaultWeights ?? {
    performance: 0.35,
    usage: 0.25,
    value: 0.2,
    features: 0.1,
    reliability: 0.1,
  };

  // Deduplicate by ID and exclude discontinued/out-of-stock
  const seenIds = new Set<string>();
  const categoryProducts = allProducts.filter((p) => {
    if (p.categorySlug !== requirements.categorySlug) return false;
    if (seenIds.has(p.id)) return false;
    seenIds.add(p.id);
    if (!p.bestPrice || p.bestPrice.availability === 'discontinued' || p.bestPrice.availability === 'out_of_stock') {
      return false;
    }
    return true;
  });

  const pricesSorted = categoryProducts.map((p) => p.bestPrice!.priceInr).sort((a, b) => a - b);
  const medianPrice = pricesSorted.length > 0 ? pricesSorted[Math.floor(pricesSorted.length / 2)] : 50000;

  // Step 5: Hard constraints filtering
  const limitations: string[] = [];
  let filtered = categoryProducts.filter((p) => {
    const price = p.bestPrice!.priceInr;
    if (requirements.minBudgetInr && price < requirements.minBudgetInr) return false;
    if (requirements.maxBudgetInr && price > requirements.maxBudgetInr) return false;
    if (requirements.minRamGb && p.specs.ramGb && p.specs.ramGb < requirements.minRamGb) return false;
    if (requirements.minStorageGb && p.specs.storageGb && p.specs.storageGb < requirements.minStorageGb) return false;
    return true;
  });

  // Apply brand preference if matches exist, otherwise explain trade-off
  if (requirements.preferredBrands.length > 0) {
    const brandMatches = filtered.filter((p) =>
      requirements.preferredBrands.some((b) => b.toLowerCase() === p.brand.toLowerCase())
    );
    if (brandMatches.length > 0) {
      filtered = brandMatches;
    } else if (filtered.length > 0) {
      limitations.push(
        `No in-stock ${requirements.categorySlug} from ${requirements.preferredBrands.join(', ')} met your exact budget; showing top verified alternatives instead.`
      );
    }
  }

  // Handle strict budget yielding too few items: check near-budget alternatives (up to +15%) honestly
  const nearBudgetCandidates: Array<{ product: EnrichedProduct; nearBudgetWarning: string }> = [];
  if (filtered.length < 3 && requirements.maxBudgetInr) {
    const stretchCap = Math.round(requirements.maxBudgetInr * 1.15);
    const stretchMatches = categoryProducts.filter((p) => {
      const price = p.bestPrice!.priceInr;
      return price > requirements.maxBudgetInr! && price <= stretchCap && !filtered.some((f) => f.id === p.id);
    });
    for (const sm of stretchMatches) {
      nearBudgetCandidates.push({
        product: sm,
        nearBudgetWarning: `Exceeds your ₹${requirements.maxBudgetInr.toLocaleString('en-IN')} cap by ₹${(sm.bestPrice!.priceInr - requirements.maxBudgetInr).toLocaleString('en-IN')}.`,
      });
    }
    if (filtered.length === 0 && nearBudgetCandidates.length > 0) {
      limitations.push(
        `No verified ${requirements.categorySlug} were found strictly under ₹${requirements.maxBudgetInr.toLocaleString('en-IN')}. Showing closest near-budget options within +15%.`
      );
    }
  }

  // Step 6 & 7: Score and rank
  const scoredStrict = filtered
    .map((product) => ({
      product,
      breakdown: computeProductScore(product, requirements, weights, medianPrice),
      nearBudgetWarning: undefined as string | undefined,
    }))
    .sort((a, b) => b.breakdown.total - a.breakdown.total);

  const scoredNear = nearBudgetCandidates
    .map(({ product, nearBudgetWarning }) => ({
      product,
      breakdown: computeProductScore(product, requirements, weights, medianPrice),
      nearBudgetWarning,
    }))
    .sort((a, b) => b.breakdown.total - a.breakdown.total);

  const combinedTop = [...scoredStrict, ...scoredNear].slice(0, 5);
  const insufficientResults = combinedTop.length === 0;

  if (insufficientResults) {
    limitations.push(
      `No in-stock products in our verified ${categoryObj?.name ?? requirements.categorySlug} catalog currently match these constraints. Try increasing your budget ceiling or switching categories — TECHVERSE will never fabricate unlisted products.`
    );
  } else if (scoredStrict.length < 3 && scoredStrict.length > 0) {
    limitations.push(
      `Only ${scoredStrict.length} verified product${scoredStrict.length === 1 ? '' : 's'} matched strictly inside your constraints.`
    );
  }

  const tiered = assignConditionalTiers(combinedTop);

  // Step 8: Grounded AI explanations (strictly over retrieved products)
  const displayQuery =
    queryText ||
    `${categoryObj?.name ?? requirements.categorySlug}${requirements.maxBudgetInr ? ` under ₹${requirements.maxBudgetInr.toLocaleString('en-IN')}` : ''} for ${requirements.usageTags.join(', ')}`;

  const aiExplanations = !insufficientResults
    ? await generateGroundedExplanations(
        displayQuery,
        requirements,
        tiered.map((t) => ({
          product: t.product,
          tierLabel: t.tierLabel,
          matchScore: t.breakdown.total,
        }))
      )
    : null;

  if (aiExplanations?.usedAi) {
    aiPowered = true;
  }

  const items: RecommendedProductItem[] = tiered.map((t) => {
    const aiText = aiExplanations?.perProduct[t.product.id];
    const priceStr = t.product.bestPrice ? `₹${t.product.bestPrice.priceInr.toLocaleString('en-IN')}` : 'Unverified price';
    return {
      product: t.product,
      tierLabel: t.tierLabel,
      matchScore: t.breakdown.total,
      scoreBreakdown: t.breakdown,
      whyRecommended:
        aiText?.whyRecommended ||
        `Scores ${t.breakdown.total}/100 for your ${requirements.usageTags.join(', ')} requirements at ${priceStr}. ${t.product.shortSummary}`,
      pros: t.product.pros,
      cons: t.product.cons,
      tradeOffs:
        aiText?.tradeOffs ||
        (t.product.cons.length > 0 ? `Key trade-off: ${t.product.cons[0]}.` : 'Verify retailer availability before ordering.'),
      nearBudgetWarning: t.nearBudgetWarning,
    };
  });

  const summary = insufficientResults
    ? `No verified ${categoryObj?.name ?? requirements.categorySlug} matched your current filters without violating budget or stock rules.`
    : aiExplanations?.summary ||
      `Found ${items.length} verified ${categoryObj?.name ?? requirements.categorySlug} ranked using category-weighted scoring across performance (${Math.round(weights.performance * 100)}%), usage fit (${Math.round(weights.usage * 100)}%), and INR value (${Math.round(weights.value * 100)}%).`;

  const response: RecommendationResponse = {
    id: `rec-${crypto.randomUUID().slice(0, 8)}`,
    query: displayQuery,
    extractedRequirements: requirements,
    weightsUsed: weights,
    aiPowered,
    aiNote,
    summary,
    limitations,
    insufficientResults,
    items,
    createdAt: new Date().toISOString(),
  };

  // Persist recommendation history to Cloud SQL PostgreSQL
  await saveRecommendationRecord(input.userId ?? null, response);

  return response;
}
