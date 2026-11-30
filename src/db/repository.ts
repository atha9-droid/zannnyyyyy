import crypto from 'crypto';
import { desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  affiliateClicks,
  articles,
  auditLogs,
  benchmarks,
  comparisons,
  compatibilityRules,
  favourites,
  newsletterSubscribers,
  pcBuildComponents,
  pcBuilds,
  productCategories,
  productLinks,
  productPrices,
  productSpecs,
  products,
  recommendationItems,
  recommendations,
  retailers,
  userPreferences,
  users,
} from './schema.ts';
import {
  SEED_ARTICLES,
  SEED_BENCHMARKS,
  SEED_CATEGORIES,
  SEED_COMPATIBILITY_RULES,
  SEED_LINKS,
  SEED_PRICES,
  SEED_PRODUCTS,
  SEED_RETAILERS,
  SEED_SPECS,
} from '../server/db/seed.ts';
import type {
  AvailabilityStatus,
  EnrichedProduct,
  PcSlotKey,
  ProductCategorySlug,
  RecommendationResponse,
  UserPublic,
} from '../shared/types.ts';

let seedPromise: Promise<void> | null = null;
let seededInProcess = false;

/**
 * Lazily seeds the Indian INR DEMO DATA catalog once on the first incoming request
 * when the database is empty. Never executes at module startup.
 */
export async function ensureSeeded(): Promise<void> {
  if (seededInProcess) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const existing = await db.select({ id: products.id }).from(products).limit(1);
      if (existing.length > 0) {
        seededInProcess = true;
        return;
      }

      for (const cat of SEED_CATEGORIES) {
        await db.insert(productCategories).values(cat).onConflictDoNothing();
      }
      for (const ret of SEED_RETAILERS) {
        await db.insert(retailers).values(ret).onConflictDoNothing();
      }
      for (const rule of SEED_COMPATIBILITY_RULES) {
        await db.insert(compatibilityRules).values(rule).onConflictDoNothing();
      }
      for (const prod of SEED_PRODUCTS) {
        await db
          .insert(products)
          .values({
            ...prod,
            createdAt: new Date(prod.createdAt),
            updatedAt: new Date(prod.updatedAt),
          })
          .onConflictDoNothing();
      }
      for (const sp of SEED_SPECS) {
        await db.insert(productSpecs).values(sp).onConflictDoNothing();
      }
      for (const bm of SEED_BENCHMARKS) {
        await db.insert(benchmarks).values(bm).onConflictDoNothing();
      }
      for (const pr of SEED_PRICES) {
        await db
          .insert(productPrices)
          .values({
            ...pr,
            verifiedAt: new Date(pr.verifiedAt),
          })
          .onConflictDoNothing();
      }
      for (const lnk of SEED_LINKS) {
        await db.insert(productLinks).values(lnk).onConflictDoNothing();
      }
      for (const art of SEED_ARTICLES) {
        await db
          .insert(articles)
          .values({
            ...art,
            publishedAt: new Date(art.publishedAt),
          })
          .onConflictDoNothing();
      }
      seededInProcess = true;
    } catch (error) {
      seedPromise = null;
      console.error('Database seed check failed:', error);
      throw new Error('Database initialization failed. Please try again later.', { cause: error });
    }
  })();

  return seedPromise;
}

export async function getAllEnrichedProducts(): Promise<EnrichedProduct[]> {
  try {
    await ensureSeeded();
    const [prodRows, specRows, bmRows, priceRows, linkRows, retailerRows] = await Promise.all([
      db.select().from(products).orderBy(desc(products.updatedAt)),
      db.select().from(productSpecs),
      db.select().from(benchmarks),
      db.select().from(productPrices),
      db.select().from(productLinks),
      db.select().from(retailers),
    ]);

    const specMap = new Map(specRows.map((s) => [s.productId, s.specs]));
    const bmMap = new Map(bmRows.map((b) => [b.productId, b]));
    const retailerMap = new Map(retailerRows.map((r) => [r.id, r]));

    return prodRows.map((p) => {
      const pPrices = priceRows.filter((pr) => pr.productId === p.id);
      const pLinks = linkRows.filter((lk) => lk.productId === p.id);

      const allPrices = pPrices
        .map((pr) => {
          const ret = retailerMap.get(pr.retailerId);
          const lnk = pLinks.find((l) => l.retailerId === pr.retailerId);
          return {
            retailerId: pr.retailerId,
            retailerName: ret?.name ?? 'Authorized Retailer',
            priceInr: pr.priceInr,
            mrpInr: pr.mrpInr ?? undefined,
            verified: pr.verified,
            verifiedAt: pr.verifiedAt.toISOString(),
            availability: pr.availability as AvailabilityStatus,
            url: lnk?.url ?? 'https://www.amazon.in/',
          };
        })
        .sort((a, b) => {
          const aStock = a.availability === 'in_stock' || a.availability === 'limited_stock' ? 0 : 1;
          const bStock = b.availability === 'in_stock' || b.availability === 'limited_stock' ? 0 : 1;
          if (aStock !== bStock) return aStock - bStock;
          return a.priceInr - b.priceInr;
        });

      const best = allPrices[0] ?? null;
      const bm = bmMap.get(p.id);

      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        categorySlug: p.categorySlug as ProductCategorySlug,
        imageUrl: p.imageUrl,
        shortSummary: p.shortSummary,
        usageTags: p.usageTags,
        pros: p.pros,
        cons: p.cons,
        verifiedRating: p.verifiedRating,
        ratingCount: p.ratingCount,
        releaseYear: p.releaseYear,
        isDemoData: p.isDemoData,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        specs: specMap.get(p.id) ?? {},
        benchmark: bm
          ? {
              id: bm.id,
              productId: bm.productId,
              singleCoreScore: bm.singleCoreScore ?? undefined,
              multiCoreScore: bm.multiCoreScore ?? undefined,
              gpuScore1080p: bm.gpuScore1080p ?? undefined,
              gpuScore1440p: bm.gpuScore1440p ?? undefined,
              gpuScore4k: bm.gpuScore4k ?? undefined,
              gamingIndex: bm.gamingIndex,
              productivityIndex: bm.productivityIndex,
              batteryIndex: bm.batteryIndex ?? undefined,
              displayIndex: bm.displayIndex ?? undefined,
              sourceLabel: bm.sourceLabel,
            }
          : null,
        bestPrice: best
          ? {
              priceInr: best.priceInr,
              mrpInr: best.mrpInr,
              verified: best.verified,
              verifiedAt: best.verifiedAt,
              availability: best.availability,
              retailerName: best.retailerName,
              retailerUrl: best.url,
              retailerId: best.retailerId,
            }
          : null,
        allPrices,
      };
    });
  } catch (error) {
    console.error('Failed to query products:', error);
    throw new Error('Unable to load hardware catalog. Please try again later.', { cause: error });
  }
}

export async function getEnrichedProductById(idOrSlug: string): Promise<EnrichedProduct | null> {
  const all = await getAllEnrichedProducts();
  return all.find((p) => p.id === idOrSlug || p.slug === idOrSlug) ?? null;
}

export async function getCategories() {
  try {
    await ensureSeeded();
    return await db.select().from(productCategories);
  } catch (error) {
    console.error('Failed to fetch categories:', error);
    throw new Error('Unable to load product categories.', { cause: error });
  }
}

export async function getRetailers() {
  try {
    await ensureSeeded();
    return await db.select().from(retailers);
  } catch (error) {
    console.error('Failed to fetch retailers:', error);
    throw new Error('Unable to load retailers.', { cause: error });
  }
}

export async function getArticles() {
  try {
    await ensureSeeded();
    const rows = await db.select().from(articles).orderBy(desc(articles.publishedAt));
    return rows.map((a) => ({
      ...a,
      publishedAt: a.publishedAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to fetch articles:', error);
    throw new Error('Unable to load tech articles.', { cause: error });
  }
}

export async function getCompatibilityRulesList() {
  try {
    await ensureSeeded();
    return await db.select().from(compatibilityRules);
  } catch (error) {
    console.error('Failed to fetch compatibility rules:', error);
    throw new Error('Unable to load compatibility rules.', { cause: error });
  }
}

export async function saveRecommendationRecord(
  userUid: string | null,
  response: RecommendationResponse
) {
  try {
    await ensureSeeded();
    await db.insert(recommendations).values({
      id: response.id,
      userUid,
      query: response.query,
      categorySlug: response.extractedRequirements.categorySlug,
      maxBudgetInr: response.extractedRequirements.maxBudgetInr ?? null,
      resultCount: response.items.length,
      aiPowered: response.aiPowered,
      responseJson: response,
      createdAt: new Date(response.createdAt),
    });

    for (const item of response.items) {
      await db.insert(recommendationItems).values({
        id: `ri-${crypto.randomUUID().slice(0, 8)}`,
        recommendationId: response.id,
        productId: item.product.id,
        tierLabel: item.tierLabel,
        matchScore: item.matchScore,
      });
    }
  } catch (error) {
    console.error('Failed to persist recommendation:', error);
    // Do not fail user recommendation display if audit insert fails
  }
}

export async function saveComparisonRecord(userUid: string | null, productIds: string[], usageFocus: string) {
  try {
    await ensureSeeded();
    await db.insert(comparisons).values({
      id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
      userUid,
      productIds,
      usageFocus,
    });
  } catch (error) {
    console.error('Failed to record comparison:', error);
  }
}

export async function recordAffiliateClick(productId: string, retailerId: string, userUid: string | null) {
  try {
    await ensureSeeded();
    await db.insert(affiliateClicks).values({
      id: `clk-${crypto.randomUUID().slice(0, 8)}`,
      productId,
      retailerId,
      userUid,
    });
  } catch (error) {
    console.error('Failed to record affiliate click:', error);
  }
}

export async function subscribeNewsletter(email: string) {
  try {
    await ensureSeeded();
    await db
      .insert(newsletterSubscribers)
      .values({
        id: `news-${crypto.randomUUID().slice(0, 8)}`,
        email: email.toLowerCase(),
      })
      .onConflictDoNothing();
  } catch (error) {
    console.error('Failed to save newsletter subscriber:', error);
    throw new Error('Unable to subscribe right now.', { cause: error });
  }
}

export async function getUserPublicProfile(uid: string): Promise<UserPublic | null> {
  try {
    const [u] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!u) return null;
    const [p] = await db.select().from(userPreferences).where(eq(userPreferences.userUid, uid)).limit(1);
    return {
      id: u.uid,
      name: u.name,
      email: u.email,
      role: u.role === 'admin' ? 'admin' : 'user',
      preferences: {
        defaultBudgetInr: p?.defaultBudgetInr ?? 70000,
        preferredBrands: p?.preferredBrands ?? [],
        primaryUsage: p?.primaryUsage ?? 'gaming',
        theme: p?.theme === 'light' ? 'light' : 'dark',
      },
      createdAt: u.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to load user profile:', error);
    throw new Error('Unable to load user profile.', { cause: error });
  }
}

export async function updateUserProfileAndPrefs(
  uid: string,
  updates: {
    name?: string;
    defaultBudgetInr?: number;
    preferredBrands?: string[];
    primaryUsage?: string;
    theme?: 'dark' | 'light';
  }
) {
  try {
    if (updates.name) {
      await db.update(users).set({ name: updates.name }).where(eq(users.uid, uid));
    }
    await db
      .insert(userPreferences)
      .values({
        userUid: uid,
        defaultBudgetInr: updates.defaultBudgetInr ?? 70000,
        preferredBrands: updates.preferredBrands ?? [],
        primaryUsage: updates.primaryUsage ?? 'gaming',
        theme: updates.theme ?? 'dark',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userUid,
        set: {
          ...(updates.defaultBudgetInr != null ? { defaultBudgetInr: updates.defaultBudgetInr } : {}),
          ...(updates.preferredBrands != null ? { preferredBrands: updates.preferredBrands } : {}),
          ...(updates.primaryUsage != null ? { primaryUsage: updates.primaryUsage } : {}),
          ...(updates.theme != null ? { theme: updates.theme } : {}),
          updatedAt: new Date(),
        },
      });
    return await getUserPublicProfile(uid);
  } catch (error) {
    console.error('Failed to update user preferences:', error);
    throw new Error('Unable to update profile settings.', { cause: error });
  }
}

export async function getUserDashboardData(uid: string) {
  try {
    await ensureSeeded();
    const allProducts = await getAllEnrichedProducts();
    const productMap = new Map(allProducts.map((p) => [p.id, p]));

    const [favRows, buildRows, recRows, cmpRows] = await Promise.all([
      db.select().from(favourites).where(eq(favourites.userUid, uid)).orderBy(desc(favourites.createdAt)),
      db.select().from(pcBuilds).where(eq(pcBuilds.userUid, uid)).orderBy(desc(pcBuilds.updatedAt)),
      db.select().from(recommendations).where(eq(recommendations.userUid, uid)).orderBy(desc(recommendations.createdAt)).limit(20),
      db.select().from(comparisons).where(eq(comparisons.userUid, uid)).orderBy(desc(comparisons.createdAt)).limit(15),
    ]);

    const buildIds = buildRows.map((b) => b.id);
    const compRows = buildIds.length
      ? await db.select().from(pcBuildComponents).where(inArray(pcBuildComponents.buildId, buildIds))
      : [];

    const savedBuilds = buildRows.map((b) => {
      const comps = compRows.filter((c) => c.buildId === b.id);
      const slots: Partial<Record<PcSlotKey, EnrichedProduct | null>> = {};
      for (const c of comps) {
        slots[c.slotKey as PcSlotKey] = productMap.get(c.productId) ?? null;
      }
      return {
        ...b,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
        slots,
      };
    });

    const favouriteProducts = favRows
      .map((f) => productMap.get(f.productId))
      .filter((p): p is EnrichedProduct => Boolean(p));

    const savedRecommendations = recRows.map((r) => r.responseJson);

    const comparisonHistory = cmpRows.map((c) => ({
      id: c.id,
      usageFocus: c.usageFocus,
      createdAt: c.createdAt.toISOString(),
      products: c.productIds.map((id) => productMap.get(id)).filter((p): p is EnrichedProduct => Boolean(p)),
    }));

    return {
      favourites: favouriteProducts,
      savedBuilds,
      savedRecommendations,
      comparisonHistory,
    };
  } catch (error) {
    console.error('Failed to fetch user dashboard:', error);
    throw new Error('Unable to load your saved dashboard data.', { cause: error });
  }
}

export async function toggleUserFavourite(uid: string, productId: string): Promise<{ favourited: boolean }> {
  try {
    await ensureSeeded();
    const existing = await db
      .select()
      .from(favourites)
      .where(eq(favourites.userUid, uid));
    const match = existing.find((f) => f.productId === productId);
    if (match) {
      await db.delete(favourites).where(eq(favourites.id, match.id));
      return { favourited: false };
    }
    await db
      .insert(favourites)
      .values({
        id: `fav-${crypto.randomUUID().slice(0, 8)}`,
        userUid: uid,
        productId,
      })
      .onConflictDoNothing();
    return { favourited: true };
  } catch (error) {
    console.error('Failed to toggle favourite:', error);
    throw new Error('Unable to update favourites.', { cause: error });
  }
}

export async function saveUserPcBuild(
  uid: string,
  payload: {
    name: string;
    budgetInr: number;
    primaryUsage: string;
    targetResolution: string;
    totalPriceInr: number;
    estimatedWattage: number;
    overallStatus: string;
    slots: Record<string, string | null>;
  }
) {
  try {
    await ensureSeeded();
    const buildId = `bld-${crypto.randomUUID().slice(0, 8)}`;
    await db.insert(pcBuilds).values({
      id: buildId,
      userUid: uid,
      name: payload.name,
      budgetInr: payload.budgetInr,
      primaryUsage: payload.primaryUsage,
      targetResolution: payload.targetResolution,
      totalPriceInr: payload.totalPriceInr,
      estimatedWattage: payload.estimatedWattage,
      overallStatus: payload.overallStatus,
    });

    for (const [slotKey, productId] of Object.entries(payload.slots)) {
      if (productId) {
        await db.insert(pcBuildComponents).values({
          id: `bc-${crypto.randomUUID().slice(0, 8)}`,
          buildId,
          slotKey,
          productId,
        });
      }
    }
    return buildId;
  } catch (error) {
    console.error('Failed to save PC build:', error);
    throw new Error('Unable to save PC build.', { cause: error });
  }
}

export async function deleteUserPcBuild(uid: string, buildId: string): Promise<boolean> {
  try {
    const existing = await db.select().from(pcBuilds).where(eq(pcBuilds.id, buildId)).limit(1);
    if (!existing.length || existing[0].userUid !== uid) return false;
    await db.delete(pcBuilds).where(eq(pcBuilds.id, buildId));
    return true;
  } catch (error) {
    console.error('Failed to delete PC build:', error);
    throw new Error('Unable to delete PC build.', { cause: error });
  }
}

export async function recordAuditLog(
  actorUid: string,
  actorEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  summary: string
) {
  try {
    await db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      actorUid,
      actorEmail,
      action,
      targetType,
      targetId,
      summary,
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

export async function getAdminDashboardSummary() {
  try {
    await ensureSeeded();
    const [
      userRows,
      prodRows,
      catRows,
      recRows,
      buildRows,
      clickRows,
      ruleRows,
      retRows,
      logRows,
    ] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(products),
      db.select().from(productCategories),
      db.select().from(recommendations).orderBy(desc(recommendations.createdAt)).limit(25),
      db.select().from(pcBuilds),
      db.select().from(affiliateClicks),
      db.select().from(compatibilityRules),
      db.select().from(retailers),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(40),
    ]);

    return {
      metrics: {
        totalUsers: userRows.length,
        totalProducts: prodRows.length,
        totalCategories: catRows.length,
        totalRecommendations: recRows.length,
        totalSavedBuilds: buildRows.length,
        totalAffiliateClicks: clickRows.length,
      },
      users: userRows.map((u) => ({
        id: u.uid,
        name: u.name,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt.toISOString(),
      })),
      recentRecommendations: recRows.map((r) => ({
        id: r.id,
        query: r.query,
        categorySlug: r.categorySlug,
        maxBudgetInr: r.maxBudgetInr,
        resultCount: r.resultCount,
        aiPowered: r.aiPowered,
        createdAt: r.createdAt.toISOString(),
      })),
      compatibilityRules: ruleRows,
      retailers: retRows,
      auditLogs: logRows.map((l) => ({
        ...l,
        actorId: l.actorUid,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error('Failed to load admin dashboard:', error);
    throw new Error('Unable to load admin metrics.', { cause: error });
  }
}

export async function createAdminProduct(
  actor: { uid: string; email: string },
  data: {
    name: string;
    brand: string;
    categorySlug: ProductCategorySlug;
    priceInr: number;
    mrpInr?: number;
    retailerId: string;
    retailerUrl?: string;
    availability: AvailabilityStatus;
    verified: boolean;
    shortSummary: string;
    usageTags: string[];
    pros: string[];
    cons: string[];
    specs: Record<string, any>;
    gamingIndex: number;
    productivityIndex: number;
  }
) {
  try {
    await ensureSeeded();
    const slugBase = `${data.brand}-${data.name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64);

    // Duplicate detection by slug or name
    const existing = await db.select().from(products).where(eq(products.slug, slugBase)).limit(1);
    if (existing.length > 0) {
      throw new Error(`Duplicate product detected: "${data.name}" already exists in the catalog.`);
    }

    const id = `prd-${crypto.randomUUID().slice(0, 8)}`;
    const defaultImgByCat: Record<string, string> = {
      laptops: '/src/assets/images/product_laptop_pro_1795844716761.jpg',
      gpus: '/src/assets/images/product_gpu_flagship_1795844717414.jpg',
      cpus: '/src/assets/images/product_cpu_processor_1795844719477.jpg',
      smartphones: '/src/assets/images/product_smartphone_flagship_1795844720849.jpg',
      monitors: '/src/assets/images/product_monitor_ultrawide_1795844721681.jpg',
    };
    const imageUrl = defaultImgByCat[data.categorySlug] ?? '/src/assets/images/hero_gaming_setup_1795844717858.jpg';

    await db.insert(products).values({
      id,
      slug: slugBase,
      name: data.name,
      brand: data.brand,
      categorySlug: data.categorySlug,
      imageUrl,
      shortSummary: data.shortSummary,
      usageTags: data.usageTags,
      pros: data.pros,
      cons: data.cons,
      verifiedRating: null,
      ratingCount: 0,
      releaseYear: new Date().getFullYear(),
      isDemoData: false,
    });

    await db.insert(productSpecs).values({
      productId: id,
      specs: data.specs,
    });

    await db.insert(benchmarks).values({
      id: `bm-${id}`,
      productId: id,
      gamingIndex: data.gamingIndex,
      productivityIndex: data.productivityIndex,
      sourceLabel: 'Admin Verified Spec Entry',
    });

    await db.insert(productPrices).values({
      id: `prc-${id}-1`,
      productId: id,
      retailerId: data.retailerId,
      priceInr: data.priceInr,
      mrpInr: data.mrpInr ?? null,
      verified: data.verified,
      verifiedAt: new Date(),
      availability: data.availability,
    });

    await db.insert(productLinks).values({
      id: `lnk-${id}-1`,
      productId: id,
      retailerId: data.retailerId,
      url: data.retailerUrl || 'https://www.amazon.in/',
      isAffiliate: true,
    });

    await recordAuditLog(actor.uid, actor.email, 'CREATE_PRODUCT', 'product', id, `Created ${data.name} (₹${data.priceInr.toLocaleString('en-IN')})`);

    return await getEnrichedProductById(id);
  } catch (error: any) {
    if (error?.message?.includes('Duplicate product')) throw error;
    console.error('Failed to create product:', error);
    throw new Error('Unable to create product in database.', { cause: error });
  }
}

export async function updateAdminProductPrice(
  actor: { uid: string; email: string },
  productId: string,
  updates: {
    priceInr: number;
    availability: AvailabilityStatus;
    verified: boolean;
    shortSummary?: string;
    specs?: Record<string, any>;
  }
) {
  try {
    await ensureSeeded();
    const existing = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    if (!existing.length) return null;

    if (updates.shortSummary) {
      await db
        .update(products)
        .set({ shortSummary: updates.shortSummary, updatedAt: new Date() })
        .where(eq(products.id, productId));
    } else {
      await db.update(products).set({ updatedAt: new Date() }).where(eq(products.id, productId));
    }

    if (updates.specs) {
      await db
        .insert(productSpecs)
        .values({ productId, specs: updates.specs })
        .onConflictDoUpdate({ target: productSpecs.productId, set: { specs: updates.specs } });
    }

    const priceRows = await db.select().from(productPrices).where(eq(productPrices.productId, productId)).limit(1);
    if (priceRows.length > 0) {
      await db
        .update(productPrices)
        .set({
          priceInr: updates.priceInr,
          availability: updates.availability,
          verified: updates.verified,
          verifiedAt: new Date(),
        })
        .where(eq(productPrices.id, priceRows[0].id));
    } else {
      await db.insert(productPrices).values({
        id: `prc-${productId}-1`,
        productId,
        retailerId: 'ret-amazon',
        priceInr: updates.priceInr,
        verified: updates.verified,
        verifiedAt: new Date(),
        availability: updates.availability,
      });
    }

    await recordAuditLog(
      actor.uid,
      actor.email,
      'UPDATE_PRODUCT_PRICE',
      'product',
      productId,
      `Updated ${existing[0].name} to ₹${updates.priceInr.toLocaleString('en-IN')} (${updates.availability})`
    );

    return await getEnrichedProductById(productId);
  } catch (error) {
    console.error('Failed to update product:', error);
    throw new Error('Unable to update product.', { cause: error });
  }
}

export async function deleteAdminProduct(actor: { uid: string; email: string }, productId: string): Promise<boolean> {
  try {
    const existing = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    if (!existing.length) return false;
    await db.delete(products).where(eq(products.id, productId));
    await recordAuditLog(actor.uid, actor.email, 'DELETE_PRODUCT', 'product', productId, `Deleted ${existing[0].name}`);
    return true;
  } catch (error) {
    console.error('Failed to delete product:', error);
    throw new Error('Unable to delete product.', { cause: error });
  }
}
