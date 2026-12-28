import type { drizzle } from "drizzle-orm/durable-sqlite";

export type CatalogDatabase = ReturnType<typeof drizzle>;
