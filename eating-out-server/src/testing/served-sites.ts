import { WorkerEntrypoint } from "cloudflare:workers";

export {
  CatalogDurableObject,
  default,
  DeveloperOperations,
  LookUpShopWorkflow,
  RecheckMenuWorkflow,
  ResearchMenuWorkflow,
  StopsDurableObject,
} from "../index";

// 店のサイトを取って読む Worker の通信を、テストが serveSites で差し替えた fetch に渡す
export class ServedSites extends WorkerEntrypoint {
  override fetch(request: Request): Promise<Response> {
    return fetch(request);
  }
}
