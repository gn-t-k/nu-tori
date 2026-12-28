import { WorkerEntrypoint } from "cloudflare:workers";
import type { SearchAnswer, SearchQuery } from "./domain/search-answer";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";

export class EatingOut extends WorkerEntrypoint<Env> {
  search(query: SearchQuery): Promise<SearchAnswer> {
    return getCatalogDurableObject(this.env).search(query);
  }
}
