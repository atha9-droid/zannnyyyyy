import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { ProductSpecs, RecommendationResponse, ScoringWeights } from '../shared/types.ts';

export const users = pgTable('users', {
  uid: text('uid').primaryKey(), // Firebase Auth UID
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  userUid: text('user_uid')
    .primaryKey()
    .references(() => users.uid, { onDelete: 'cascade' }),
  defaultBudgetInr: integer('default_budget_inr').notNull().default(70000),
  preferredBrands: jsonb('preferred_brands').$type<string[]>().notNull().default([]),
  primaryUsage: text('primary_usage').notNull().default('gaming'),
  theme: text('theme').notNull().default('dark'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const productCategories = pgTable('product_categories', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  group: text('group').notNull(), // 'devices' | 'components' | 'peripherals'
  description: text('description').notNull(),
  defaultWeights: jsonb('default_weights').$type<ScoringWeights>().notNull(),
});

export const retailers = pgTable('retailers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  domain: text('domain').notNull(),
  country: text('country').notNull().default('IN'),
  trusted: boolean('trusted').notNull().default(true),
});

export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    brand: text('brand').notNull(),
    categorySlug: text('category_slug')
      .notNull()
      .references(() => productCategories.slug),
    imageUrl: text('image_url').notNull(),
    shortSummary: text('short_summary').notNull(),
    usageTags: jsonb('usage_tags').$type<string[]>().notNull().default([]),
    pros: jsonb('pros').$type<string[]>().notNull().default([]),
    cons: jsonb('cons').$type<string[]>().notNull().default([]),
    verifiedRating: doublePrecision('verified_rating'),
    ratingCount: integer('rating_count').notNull().default(0),
    releaseYear: integer('release_year').notNull().default(2024),
    isDemoData: boolean('is_demo_data').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_products_category').on(table.categorySlug),
    index('idx_products_brand').on(table.brand),
  ]
);

export const productSpecs = pgTable('product_specs', {
  productId: text('product_id')
    .primaryKey()
    .references(() => products.id, { onDelete: 'cascade' }),
  specs: jsonb('specs').$type<ProductSpecs>().notNull().default({}),
});

export const productPrices = pgTable(
  'product_prices',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    retailerId: text('retailer_id')
      .notNull()
      .references(() => retailers.id),
    priceInr: integer('price_inr').notNull(),
    mrpInr: integer('mrp_inr'),
    verified: boolean('verified').notNull().default(true),
    verifiedAt: timestamp('verified_at').defaultNow().notNull(),
    availability: text('availability').notNull().default('in_stock'),
  },
  (table) => [index('idx_prices_product').on(table.productId)]
);

export const productLinks = pgTable(
  'product_links',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    retailerId: text('retailer_id')
      .notNull()
      .references(() => retailers.id),
    url: text('url').notNull(),
    isAffiliate: boolean('is_affiliate').notNull().default(true),
  },
  (table) => [index('idx_links_product').on(table.productId)]
);

export const benchmarks = pgTable('benchmarks', {
  id: text('id').primaryKey(),
  productId: text('product_id')
    .notNull()
    .unique()
    .references(() => products.id, { onDelete: 'cascade' }),
  singleCoreScore: integer('single_core_score'),
  multiCoreScore: integer('multi_core_score'),
  gpuScore1080p: integer('gpu_score_1080p'),
  gpuScore1440p: integer('gpu_score_1440p'),
  gpuScore4k: integer('gpu_score_4k'),
  gamingIndex: integer('gaming_index').notNull().default(70),
  productivityIndex: integer('productivity_index').notNull().default(70),
  batteryIndex: integer('battery_index'),
  displayIndex: integer('display_index'),
  sourceLabel: text('source_label').notNull(),
});

export const compatibilityRules = pgTable('compatibility_rules', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  categoryPair: text('category_pair').notNull(),
  severity: text('severity').notNull(),
  description: text('description').notNull(),
  active: boolean('active').notNull().default(true),
});

export const pcBuilds = pgTable(
  'pc_builds',
  {
    id: text('id').primaryKey(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    budgetInr: integer('budget_inr').notNull(),
    primaryUsage: text('primary_usage').notNull().default('gaming'),
    targetResolution: text('target_resolution').notNull().default('1080p'),
    totalPriceInr: integer('total_price_inr').notNull(),
    estimatedWattage: integer('estimated_wattage').notNull(),
    overallStatus: text('overall_status').notNull().default('compatible'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_pc_builds_user').on(table.userUid)]
);

export const pcBuildComponents = pgTable(
  'pc_build_components',
  {
    id: text('id').primaryKey(),
    buildId: text('build_id')
      .notNull()
      .references(() => pcBuilds.id, { onDelete: 'cascade' }),
    slotKey: text('slot_key').notNull(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
  },
  (table) => [index('idx_build_components_build').on(table.buildId)]
);

export const recommendations = pgTable(
  'recommendations',
  {
    id: text('id').primaryKey(),
    userUid: text('user_uid').references(() => users.uid, { onDelete: 'set null' }),
    query: text('query').notNull(),
    categorySlug: text('category_slug').notNull(),
    maxBudgetInr: integer('max_budget_inr'),
    resultCount: integer('result_count').notNull().default(0),
    aiPowered: boolean('ai_powered').notNull().default(false),
    responseJson: jsonb('response_json').$type<RecommendationResponse>().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_recommendations_user').on(table.userUid)]
);

export const recommendationItems = pgTable(
  'recommendation_items',
  {
    id: text('id').primaryKey(),
    recommendationId: text('recommendation_id')
      .notNull()
      .references(() => recommendations.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    tierLabel: text('tier_label').notNull(),
    matchScore: integer('match_score').notNull(),
  },
  (table) => [index('idx_rec_items_rec').on(table.recommendationId)]
);

export const comparisons = pgTable('comparisons', {
  id: text('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid, { onDelete: 'set null' }),
  productIds: jsonb('product_ids').$type<string[]>().notNull(),
  usageFocus: text('usage_focus').notNull().default('balanced'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const favourites = pgTable(
  'favourites',
  {
    id: text('id').primaryKey(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uidx_fav_user_product').on(table.userUid, table.productId)]
);

export const affiliateClicks = pgTable('affiliate_clicks', {
  id: text('id').primaryKey(),
  productId: text('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  retailerId: text('retailer_id').notNull(),
  userUid: text('user_uid'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  summary: text('summary').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const articles = pgTable('articles', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  readMinutes: integer('read_minutes').notNull().default(5),
  publishedAt: timestamp('published_at').defaultNow().notNull(),
  author: text('author').notNull(),
  excerpt: text('excerpt').notNull(),
  content: jsonb('content').$type<string[]>().notNull(),
  imageUrl: text('image_url').notNull(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const productsRelations = relations(products, ({ one, many }) => ({
  specRow: one(productSpecs, {
    fields: [products.id],
    references: [productSpecs.productId],
  }),
  benchmark: one(benchmarks, {
    fields: [products.id],
    references: [benchmarks.productId],
  }),
  prices: many(productPrices),
  links: many(productLinks),
}));

export const productPricesRelations = relations(productPrices, ({ one }) => ({
  product: one(products, {
    fields: [productPrices.productId],
    references: [products.id],
  }),
  retailer: one(retailers, {
    fields: [productPrices.retailerId],
    references: [retailers.id],
  }),
}));

export const productLinksRelations = relations(productLinks, ({ one }) => ({
  product: one(products, {
    fields: [productLinks.productId],
    references: [products.id],
  }),
  retailer: one(retailers, {
    fields: [productLinks.retailerId],
    references: [retailers.id],
  }),
}));

export const pcBuildsRelations = relations(pcBuilds, ({ many }) => ({
  components: many(pcBuildComponents),
}));

export const pcBuildComponentsRelations = relations(pcBuildComponents, ({ one }) => ({
  build: one(pcBuilds, {
    fields: [pcBuildComponents.buildId],
    references: [pcBuilds.id],
  }),
  product: one(products, {
    fields: [pcBuildComponents.productId],
    references: [products.id],
  }),
}));
