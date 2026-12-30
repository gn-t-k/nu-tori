import {
  foreignKey,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";
import { aiPurposes } from "../domain/ai-purpose";
import { checkFailureReasons } from "../domain/check-failure-reason";
import { reasonsOfRememberedRows } from "../domain/check-menu-rows";
import { evidences } from "../domain/evidence";
import { failureReasons } from "../domain/failure-reason";
import { lookupMissReasons } from "../domain/lookup-miss-reason";
import type { Domain } from "../domain/parse-domain";
import type { OfficialUrl } from "../domain/parse-official-url";
import { requesterStartKinds } from "../domain/requester-limits";
import { nutrientUnits } from "../domain/search-answer";

const shops = sqliteTable("shops", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().unique(),
});

const shopDomains = sqliteTable(
  "shop_domains",
  {
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
    domain: text("domain").$type<Domain>().notNull(),
    evidence: text("evidence", { enum: evidences }).notNull(),
    learnedAt: integer("learned_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.shopId, table.domain] })],
);

const shopNames = sqliteTable(
  "shop_names",
  {
    nameKey: text("name_key").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
    evidence: text("evidence", { enum: evidences }).notNull(),
    learnedAt: integer("learned_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("shop_names_shop_id").on(table.shopId)],
);

const searches = sqliteTable(
  "searches",
  {
    id: integer("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("searches_shop_id_started_at").on(table.shopId, table.startedAt)],
);

// 空くのを待っていた調べものを、Cloudflare Workflows が動かし始めた時刻
const searchPickups = sqliteTable("search_pickups", {
  searchId: integer("search_id")
    .primaryKey()
    .references(() => searches.id, { onDelete: "cascade" }),
  pickedUpAt: integer("picked_up_at", { mode: "timestamp_ms" }).notNull(),
});

const searchFindings = sqliteTable("search_findings", {
  searchId: integer("search_id")
    .primaryKey()
    .references(() => searches.id, { onDelete: "cascade" }),
  sourceUrl: text("source_url").notNull(),
  foundAt: integer("found_at", { mode: "timestamp_ms" }).notNull(),
});

const searchMisses = sqliteTable("search_misses", {
  searchId: integer("search_id")
    .primaryKey()
    .references(() => searches.id, { onDelete: "cascade" }),
  reason: text("reason", { enum: failureReasons }).notNull(),
  missedAt: integer("missed_at", { mode: "timestamp_ms" }).notNull(),
});

const searchPages = sqliteTable(
  "search_pages",
  {
    searchId: integer("search_id")
      .notNull()
      .references(() => searches.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    url: text("url").notNull(),
  },
  (table) => [primaryKey({ columns: [table.searchId, table.position] })],
);

// content_hash の null は、開けなかったページ
const searchPageReadings = sqliteTable(
  "search_page_readings",
  {
    searchId: integer("search_id").notNull(),
    position: integer("position").notNull(),
    contentHash: text("content_hash"),
    failureReason: text("failure_reason", { enum: failureReasons }),
  },
  (table) => [
    primaryKey({ columns: [table.searchId, table.position] }),
    foreignKey({
      columns: [table.searchId, table.position],
      foreignColumns: [searchPages.searchId, searchPages.position],
    }).onDelete("cascade"),
  ],
);

const searchRows = sqliteTable(
  "search_rows",
  {
    id: integer("id").primaryKey(),
    searchId: integer("search_id").notNull(),
    pagePosition: integer("page_position").notNull(),
    section: text("section"),
    name: text("name").notNull(),
    size: text("size"),
    energyKcal: real("energy_kcal").notNull(),
    proteinG: real("protein_g"),
    fatG: real("fat_g"),
    carbohydrateG: real("carbohydrate_g"),
    saltG: real("salt_g"),
  },
  (table) => [
    foreignKey({
      columns: [table.searchId, table.pagePosition],
      foreignColumns: [searchPageReadings.searchId, searchPageReadings.position],
    }).onDelete("cascade"),
    index("search_rows_search_id_page_position").on(table.searchId, table.pagePosition),
  ],
);

const searchRejectedRows = sqliteTable(
  "search_rejected_rows",
  {
    id: integer("id").primaryKey(),
    searchId: integer("search_id").notNull(),
    pagePosition: integer("page_position").notNull(),
    name: text("name").notNull(),
    size: text("size"),
    reason: text("reason", { enum: reasonsOfRememberedRows }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.searchId, table.pagePosition],
      foreignColumns: [searchPageReadings.searchId, searchPageReadings.position],
    }).onDelete("cascade"),
    index("search_rejected_rows_search_id_page_position").on(table.searchId, table.pagePosition),
  ],
);

const menus = sqliteTable(
  "menus",
  {
    id: integer("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
    contentHash: text("content_hash").notNull(),
    readAt: integer("read_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    unique().on(table.id, table.shopId),
    index("menus_shop_id_read_at").on(table.shopId, table.readAt),
  ],
);

// 調べて入れた表が、どのページを見てできたか。content_hash の null は、調べたときに開けなかったページ
const menuPages = sqliteTable(
  "menu_pages",
  {
    menuId: integer("menu_id")
      .notNull()
      .references(() => menus.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    url: text("url").notNull(),
    contentHash: text("content_hash"),
  },
  (table) => [primaryKey({ columns: [table.menuId, table.position] })],
);

const menuItems = sqliteTable(
  "menu_items",
  {
    id: integer("id").primaryKey(),
    menuId: integer("menu_id")
      .notNull()
      .references(() => menus.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    section: text("section"),
    name: text("name").notNull(),
  },
  (table) => [index("menu_items_menu_id").on(table.menuId)],
);

const menuItemSizes = sqliteTable(
  "menu_item_sizes",
  {
    id: integer("id").primaryKey(),
    menuItemId: integer("menu_item_id")
      .notNull()
      .references(() => menuItems.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    size: text("size"),
    energyKcal: real("energy_kcal").notNull(),
    proteinG: real("protein_g"),
    fatG: real("fat_g"),
    carbohydrateG: real("carbohydrate_g"),
    saltG: real("salt_g"),
  },
  (table) => [index("menu_item_sizes_menu_item_id").on(table.menuItemId)],
);

const menuItemSizeNutrients = sqliteTable(
  "menu_item_size_nutrients",
  {
    id: integer("id").primaryKey(),
    menuItemSizeId: integer("menu_item_size_id")
      .notNull()
      .references(() => menuItemSizes.id, { onDelete: "cascade" }),
    nutrient: text("nutrient").notNull(),
    amount: real("amount").notNull(),
    unit: text("unit", { enum: nutrientUnits }).notNull(),
  },
  (table) => [index("menu_item_size_nutrients_menu_item_size_id").on(table.menuItemSizeId)],
);

const menuRejectedSizes = sqliteTable(
  "menu_rejected_sizes",
  {
    id: integer("id").primaryKey(),
    menuId: integer("menu_id")
      .notNull()
      .references(() => menus.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    size: text("size"),
    reason: text("reason", { enum: reasonsOfRememberedRows }).notNull(),
  },
  (table) => [index("menu_rejected_sizes_menu_id").on(table.menuId)],
);

const menuRetractions = sqliteTable("menu_retractions", {
  menuId: integer("menu_id")
    .primaryKey()
    .references(() => menus.id, { onDelete: "cascade" }),
  retractedAt: integer("retracted_at", { mode: "timestamp_ms" }).notNull(),
});

const checks = sqliteTable(
  "checks",
  {
    id: integer("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
    sourceUrl: text("source_url").$type<OfficialUrl>().notNull(),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    unique().on(table.id, table.shopId),
    index("checks_shop_id_started_at").on(table.shopId, table.startedAt),
    index("checks_started_at").on(table.startedAt),
  ],
);

const checkConfirmations = sqliteTable(
  "check_confirmations",
  {
    checkId: integer("check_id").primaryKey(),
    shopId: integer("shop_id").notNull(),
    menuId: integer("menu_id").notNull(),
    confirmedAt: integer("confirmed_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.checkId, table.shopId],
      foreignColumns: [checks.id, checks.shopId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.menuId, table.shopId],
      foreignColumns: [menus.id, menus.shopId],
    }).onDelete("cascade"),
    index("check_confirmations_shop_id_confirmed_at").on(table.shopId, table.confirmedAt),
  ],
);

const checkFailures = sqliteTable("check_failures", {
  checkId: integer("check_id")
    .primaryKey()
    .references(() => checks.id, { onDelete: "cascade" }),
  reason: text("reason", { enum: checkFailureReasons }).notNull(),
  failedAt: integer("failed_at", { mode: "timestamp_ms" }).notNull(),
});

const checkRejectedContents = sqliteTable("check_rejected_contents", {
  checkId: integer("check_id")
    .primaryKey()
    .references(() => checks.id, { onDelete: "cascade" }),
  contentHash: text("content_hash").notNull(),
  readerVersion: integer("reader_version").notNull(),
});

const lookups = sqliteTable(
  "lookups",
  {
    id: integer("id").primaryKey(),
    nameKey: text("name_key").notNull(),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("lookups_name_key").on(table.nameKey),
    index("lookups_started_at").on(table.startedAt),
  ],
);

const lookupShops = sqliteTable(
  "lookup_shops",
  {
    lookupId: integer("lookup_id")
      .notNull()
      .references(() => lookups.id, { onDelete: "cascade" }),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
  },
  (table) => [primaryKey({ columns: [table.lookupId, table.shopId] })],
);

const lookupMisses = sqliteTable("lookup_misses", {
  lookupId: integer("lookup_id")
    .primaryKey()
    .references(() => lookups.id),
  reason: text("reason", { enum: lookupMissReasons }).notNull(),
  missedAt: integer("missed_at", { mode: "timestamp_ms" }).notNull(),
});

// 見分けが終わって店を調べ始めるまで、頼んだ人の符号を覚えておく
const lookupRequesters = sqliteTable("lookup_requesters", {
  lookupId: integer("lookup_id")
    .primaryKey()
    .references(() => lookups.id, { onDelete: "cascade" }),
  requester: text("requester").notNull(),
});

// 1回ずつの行を足すと、並び順から、誰がどの店を聞いたかをたどれるので、回数に足し込む
const requesterStarts = sqliteTable(
  "requester_starts",
  {
    startedOn: text("started_on").notNull(),
    requester: text("requester").notNull(),
    kind: text("kind", { enum: requesterStartKinds }).notNull(),
    startCount: integer("start_count").notNull(),
  },
  (table) => [primaryKey({ columns: [table.startedOn, table.requester, table.kind] })],
);

const aiCalls = sqliteTable(
  "ai_calls",
  {
    id: integer("id").primaryKey(),
    purpose: text("purpose", { enum: aiPurposes }).notNull(),
    model: text("model").notNull(),
    calledAt: integer("called_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("ai_calls_called_at").on(table.calledAt)],
);

const aiCallUsages = sqliteTable("ai_call_usages", {
  aiCallId: integer("ai_call_id")
    .primaryKey()
    .references(() => aiCalls.id),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  cacheReadInputTokens: integer("cache_read_input_tokens").notNull().default(0),
  cacheCreationInputTokens: integer("cache_creation_input_tokens").notNull().default(0),
  webSearchCount: integer("web_search_count").notNull().default(0),
});

// 始めるときの見積もり。使った量が返らない呼び出しの費用に使う
const aiCallEstimates = sqliteTable("ai_call_estimates", {
  aiCallId: integer("ai_call_id")
    .primaryKey()
    .references(() => aiCalls.id),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  webSearchCount: integer("web_search_count").notNull(),
});

const searchAiCalls = sqliteTable(
  "search_ai_calls",
  {
    aiCallId: integer("ai_call_id")
      .primaryKey()
      .references(() => aiCalls.id),
    searchId: integer("search_id")
      .notNull()
      .references(() => searches.id, { onDelete: "cascade" }),
  },
  (table) => [index("search_ai_calls_search_id").on(table.searchId)],
);

export const catalogTables = {
  shops,
  shopDomains,
  shopNames,
  searches,
  searchPickups,
  searchFindings,
  searchMisses,
  searchPages,
  searchPageReadings,
  searchRows,
  searchRejectedRows,
  searchAiCalls,
  menus,
  menuPages,
  menuItems,
  menuItemSizes,
  menuItemSizeNutrients,
  menuRejectedSizes,
  menuRetractions,
  checks,
  checkConfirmations,
  checkFailures,
  checkRejectedContents,
  lookups,
  lookupShops,
  lookupMisses,
  lookupRequesters,
  requesterStarts,
  aiCalls,
  aiCallUsages,
  aiCallEstimates,
};
