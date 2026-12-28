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
import { failureReasons } from "../domain/failure-reason";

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
    domain: text("domain").notNull(),
    // developer は開発者の一覧、model は検索しない AI の答え
    evidence: text("evidence", { enum: ["developer", "model"] }).notNull(),
    learnedAt: integer("learned_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.shopId, table.domain] })],
);

// 1つの店に決まった呼び名。nameKey は normalizeName でそろえた字
const shopNames = sqliteTable(
  "shop_names",
  {
    nameKey: text("name_key").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
    learnedAt: integer("learned_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("shop_names_shop_id").on(table.shopId)],
);

// 店の公式の表がどこにあるかを探した1回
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

// ある時点の店の表まるごと。contentHash は、日付を除いた文字から取る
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

// 値の NULL は、店が公表していないこと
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
    unit: text("unit").notNull(),
  },
  (table) => [index("menu_item_size_nutrients_menu_item_size_id").on(table.menuItemSizeId)],
);

// 値の検査で落とした行。値は持たず、「あるが返せない」と答えるためだけに使う
const menuRejectedSizes = sqliteTable(
  "menu_rejected_sizes",
  {
    id: integer("id").primaryKey(),
    menuId: integer("menu_id")
      .notNull()
      .references(() => menus.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    size: text("size"),
    reason: text("reason").notNull(),
  },
  (table) => [index("menu_rejected_sizes_menu_id").on(table.menuId)],
);

// 間違っていた表の取り消し
const menuRetractions = sqliteTable("menu_retractions", {
  menuId: integer("menu_id")
    .primaryKey()
    .references(() => menus.id, { onDelete: "cascade" }),
  retractedAt: integer("retracted_at", { mode: "timestamp_ms" }).notNull(),
});

// 店の表を取りに行った1回
const checks = sqliteTable(
  "checks",
  {
    id: integer("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
    sourceUrl: text("source_url").notNull(),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    unique().on(table.id, table.shopId),
    index("checks_shop_id_started_at").on(table.shopId, table.startedAt),
  ],
);

// 中身が変わっていなければ前と同じ menus を、変わっていれば新しい menus を指す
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
  reason: text("reason", { enum: failureReasons }).notNull(),
  failedAt: integer("failed_at", { mode: "timestamp_ms" }).notNull(),
});

// 読んだが入れなかった中身。中身も読み方の版も同じあいだは、AI に読ませ直さない
const checkRejectedContents = sqliteTable("check_rejected_contents", {
  checkId: integer("check_id")
    .primaryKey()
    .references(() => checks.id, { onDelete: "cascade" }),
  contentHash: text("content_hash").notNull(),
  readerVersion: integer("reader_version").notNull(),
});

export const catalogTables = {
  shops,
  shopDomains,
  shopNames,
  searches,
  searchFindings,
  searchMisses,
  menus,
  menuItems,
  menuItemSizes,
  menuItemSizeNutrients,
  menuRejectedSizes,
  menuRetractions,
  checks,
  checkConfirmations,
  checkFailures,
  checkRejectedContents,
};
