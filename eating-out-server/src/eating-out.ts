import { WorkerEntrypoint } from "cloudflare:workers";
import type { SearchAnswer, SearchQuery } from "./domain/search-answer";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";

// 使う側に渡す口。ここに足したものは使う側から呼べるので、止める・消すは DeveloperOperations に置く
export class EatingOut extends WorkerEntrypoint<Env> {
  search(query: SearchQuery): Promise<SearchAnswer> {
    return getCatalogDurableObject(this.env).search(query);
  }
}
