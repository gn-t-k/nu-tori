import { withSentry } from "@sentry/cloudflare";
import { WorkerEntrypoint } from "cloudflare:workers";
import type { SearchAnswer, SearchQuery } from "./domain/search-answer";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { createSentryOptions } from "./observability/create-sentry-options";

class EatingOutBase extends WorkerEntrypoint<Env> {
  search(query: SearchQuery): Promise<SearchAnswer> {
    return getCatalogDurableObject(this.env).search(query);
  }
}

export const EatingOut = withSentry(createSentryOptions, EatingOutBase);
