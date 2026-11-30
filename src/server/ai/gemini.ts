import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { EnrichedProduct, ProductCategorySlug, StructuredRequirements } from '../../shared/types.ts';

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface AiExtractionResult {
  usedAi: boolean;
  aiError?: string;
  requirements: StructuredRequirements;
}

const VALID_CATEGORIES: ProductCategorySlug[] = [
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
];

function deterministicFallbackExtract(query: string): StructuredRequirements {
  const q = query.toLowerCase();

  let categorySlug: ProductCategorySlug = 'laptops';
  if (/\b(phone|smartphone|mobile|5g phone)\b/.test(q)) categorySlug = 'smartphones';
  else if (/\b(tablet|ipad|tab)\b/.test(q)) categorySlug = 'tablets';
  else if (/\b(gpu|graphics card|rtx|radeon|rx \d|video card)\b/.test(q) && !/\blaptop\b/.test(q)) categorySlug = 'gpus';
  else if (/\b(cpu|processor|ryzen \d|core i\d)\b/.test(q) && !/\blaptop\b/.test(q)) categorySlug = 'cpus';
  else if (/\b(monitor|display|screen|27 inch|144hz|4k monitor)\b/.test(q) && !/\blaptop\b/.test(q)) categorySlug = 'monitors';
  else if (/\b(motherboard|mobo|b550|b650|b760|z790)\b/.test(q)) categorySlug = 'motherboards';
  else if (/\b(ssd|nvme|m\.2)\b/.test(q) && !/\blaptop\b/.test(q)) categorySlug = 'ssds';
  else if (/\b(hdd|hard drive)\b/.test(q)) categorySlug = 'hdds';
  else if (/\b(ram|ddr4|ddr5|memory kit)\b/.test(q) && !/\blaptop\b/.test(q)) categorySlug = 'ram';
  else if (/\b(psu|power supply|smps)\b/.test(q)) categorySlug = 'psus';
  else if (/\b(cabinet|pc case|chassis)\b/.test(q)) categorySlug = 'cabinets';
  else if (/\b(cooler|aio|heatsink)\b/.test(q)) categorySlug = 'coolers';
  else if (/\b(keyboard|mouse|headset|accessory|accessories)\b/.test(q)) categorySlug = 'accessories';
  else if (/\b(desktop|gaming pc|pc tower|prebuilt)\b/.test(q)) categorySlug = 'desktops';

  // Extract INR budget (handles 60,000 / 60000 / 60k / 1.2 lakh)
  let maxBudgetInr: number | undefined;
  const lakhMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac)/i);
  if (lakhMatch) {
    maxBudgetInr = Math.round(parseFloat(lakhMatch[1]) * 100000);
  } else {
    const kMatch = q.match(/(?:under|below|around|budget|within|rs\.?|inr|₹)?\s*(\d{2,3})\s*k\b/i);
    if (kMatch) {
      maxBudgetInr = parseInt(kMatch[1], 10) * 1000;
    } else {
      const numMatch = q.match(/(?:under|below|around|budget|within|max|rs\.?|inr|₹)\s*₹?\s*([\d,]{4,8})/i);
      if (numMatch) {
        const parsed = parseInt(numMatch[1].replace(/,/g, ''), 10);
        if (parsed >= 1500 && parsed <= 2000000) maxBudgetInr = parsed;
      }
    }
  }

  const usageTags: string[] = [];
  if (/gam(ing|e|er)|fps|aaa|esports/.test(q)) usageTags.push('gaming');
  if (/cod(ing|e)|program|develop|software|docker/.test(q)) usageTags.push('coding');
  if (/video edit|premiere|davinci|editing|creator/.test(q)) usageTags.push('video-editing');
  if (/college|student|study|university/.test(q)) usageTags.push('college');
  if (/1440p|2k|qhd/.test(q)) usageTags.push('1440p');
  if (/1080p|fhd/.test(q)) usageTags.push('1080p');
  if (/4k|uhd/.test(q)) usageTags.push('4k');
  if (/camera|photo|photography/.test(q)) usageTags.push('camera');
  if (/battery|travel|lightweight|portable/.test(q)) usageTags.push('portability');
  if (/stream|obs/.test(q)) usageTags.push('streaming');
  if (/3d|blender|render|workstation/.test(q)) usageTags.push('3d-rendering');
  if (usageTags.length === 0) usageTags.push('everyday');

  const knownBrands = [
    'Lenovo', 'ASUS', 'Acer', 'HP', 'Apple', 'Dell', 'MSI', 'Gigabyte',
    'AMD', 'Intel', 'NVIDIA', 'OnePlus', 'POCO', 'Nothing', 'iQOO', 'Samsung',
    'Xiaomi', 'LG', 'Corsair', 'Deepcool', 'Lian Li', 'Keychron', 'Logitech',
  ];
  const preferredBrands = knownBrands.filter((b) => q.includes(b.toLowerCase()));

  let performancePriority: StructuredRequirements['performancePriority'] = 'balanced';
  if (usageTags.includes('gaming')) performancePriority = 'gaming';
  else if (usageTags.includes('video-editing') || usageTags.includes('3d-rendering') || usageTags.includes('coding'))
    performancePriority = 'productivity';
  else if (usageTags.includes('portability')) performancePriority = 'portability';
  else if (/budget|value|cheap|best value/.test(q)) performancePriority = 'value';

  return {
    categorySlug,
    maxBudgetInr,
    usageTags,
    preferredBrands,
    performancePriority,
  };
}

export async function extractStructuredRequirements(query: string): Promise<AiExtractionResult> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      usedAi: false,
      aiError: 'Gemini API key is not configured on the server; used structured rule-based parser on the live database.',
      requirements: deterministicFallbackExtract(query),
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Parse this Indian tech buyer request into structured product search criteria (currency INR ₹).
User query: "${query.slice(0, 500)}"
Return strictly valid JSON matching the schema.`,
      config: {
        systemInstruction:
          'You are a hardware requirement parser for an Indian tech platform (INR). Extract only requirements stated or directly implied by the user. Never invent product models. Choose the single closest categorySlug from the allowed enum.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            categorySlug: {
              type: Type.STRING,
              description: `One of: ${VALID_CATEGORIES.join(', ')}`,
            },
            minBudgetInr: { type: Type.INTEGER, description: 'Minimum budget in INR if mentioned, else 0' },
            maxBudgetInr: { type: Type.INTEGER, description: 'Maximum budget in INR if mentioned, else 0' },
            usageTags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Lowercase usage keywords like gaming, coding, college, video-editing, 1440p, 1080p, 4k, camera, portability, streaming, workstation',
            },
            preferredBrands: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Preferred brands explicitly mentioned by user, empty array if none',
            },
            performancePriority: {
              type: Type.STRING,
              description: 'One of: balanced, gaming, productivity, portability, value, display',
            },
            minRamGb: { type: Type.INTEGER, description: 'Minimum RAM in GB if requested, else 0' },
            minStorageGb: { type: Type.INTEGER, description: 'Minimum storage in GB if requested, else 0' },
            displayPreference: { type: Type.STRING, description: 'Any display preference like OLED, 144Hz, 1440p, 100% sRGB, else empty string' },
          },
          required: ['categorySlug', 'usageTags', 'preferredBrands', 'performancePriority'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    const cat = VALID_CATEGORIES.includes(parsed.categorySlug as ProductCategorySlug)
      ? (parsed.categorySlug as ProductCategorySlug)
      : deterministicFallbackExtract(query).categorySlug;

    const validPriorities = ['balanced', 'gaming', 'productivity', 'portability', 'value', 'display'];
    const priority = validPriorities.includes(String(parsed.performancePriority))
      ? (parsed.performancePriority as StructuredRequirements['performancePriority'])
      : 'balanced';

    const maxB = typeof parsed.maxBudgetInr === 'number' && parsed.maxBudgetInr > 0 ? parsed.maxBudgetInr : undefined;
    const minB = typeof parsed.minBudgetInr === 'number' && parsed.minBudgetInr > 0 ? parsed.minBudgetInr : undefined;

    return {
      usedAi: true,
      requirements: {
        categorySlug: cat,
        minBudgetInr: minB,
        maxBudgetInr: maxB,
        usageTags: Array.isArray(parsed.usageTags) ? parsed.usageTags.map(String).slice(0, 8) : ['everyday'],
        preferredBrands: Array.isArray(parsed.preferredBrands) ? parsed.preferredBrands.map(String).slice(0, 6) : [],
        performancePriority: priority,
        minRamGb: typeof parsed.minRamGb === 'number' && parsed.minRamGb > 0 ? parsed.minRamGb : undefined,
        minStorageGb: typeof parsed.minStorageGb === 'number' && parsed.minStorageGb > 0 ? parsed.minStorageGb : undefined,
        displayPreference: typeof parsed.displayPreference === 'string' && parsed.displayPreference.trim() ? parsed.displayPreference.trim() : undefined,
      },
    };
  } catch (err) {
    console.error('Gemini requirement extraction error:', err);
    return {
      usedAi: false,
      aiError: 'AI parsing temporarily unavailable; used deterministic query parser against the verified database.',
      requirements: deterministicFallbackExtract(query),
    };
  }
}

export interface GroundedAiExplanations {
  usedAi: boolean;
  aiError?: string;
  summary: string;
  perProduct: Record<string, { whyRecommended: string; tradeOffs: string }>;
}

export async function generateGroundedExplanations(
  userQuery: string,
  requirements: StructuredRequirements,
  candidates: Array<{ product: EnrichedProduct; tierLabel: string; matchScore: number }>
): Promise<GroundedAiExplanations | null> {
  const ai = getGeminiClient();
  if (!ai || candidates.length === 0) return null;

  const groundedContext = candidates.map(({ product, tierLabel, matchScore }) => ({
    id: product.id,
    name: product.name,
    brand: product.brand,
    priceInr: product.bestPrice?.priceInr ?? null,
    verified: product.bestPrice?.verified ?? false,
    tierLabel,
    matchScore,
    specs: product.specs,
    pros: product.pros,
    cons: product.cons,
    gamingIndex: product.benchmark?.gamingIndex,
    productivityIndex: product.benchmark?.productivityIndex,
  }));

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `User request: "${userQuery.slice(0, 400)}"
Extracted requirements: ${JSON.stringify(requirements)}
Retrieved verified products from database (DO NOT invent any other product, price, or spec):
${JSON.stringify(groundedContext)}

Write a concise overall buying summary (2 sentences max, INR currency) and for each retrieved product ID write:
- whyRecommended: 1-2 concrete sentences referencing ONLY the verified specs & INR price above.
- tradeOffs: 1 honest sentence on real compromises or limitations from the specs/cons above.`,
      config: {
        systemInstruction:
          'You are TECHVERSE Hardware Advisor for Indian buyers. Base every claim strictly on the provided JSON product data. Never hallucinate specs, prices, or external models.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            explanations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: { type: Type.STRING },
                  whyRecommended: { type: Type.STRING },
                  tradeOffs: { type: Type.STRING },
                },
                required: ['productId', 'whyRecommended', 'tradeOffs'],
              },
            },
          },
          required: ['summary', 'explanations'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      summary?: string;
      explanations?: Array<{ productId: string; whyRecommended: string; tradeOffs: string }>;
    };

    const perProduct: Record<string, { whyRecommended: string; tradeOffs: string }> = {};
    for (const item of parsed.explanations ?? []) {
      perProduct[item.productId] = {
        whyRecommended: item.whyRecommended,
        tradeOffs: item.tradeOffs,
      };
    }

    return {
      usedAi: true,
      summary: parsed.summary || 'Recommendations ranked from verified catalog specifications and INR street prices.',
      perProduct,
    };
  } catch (err) {
    console.error('Gemini explanation generation error:', err);
    return null;
  }
}
