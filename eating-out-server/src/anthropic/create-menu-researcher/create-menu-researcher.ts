import Anthropic from "@anthropic-ai/sdk";
import type { MenuResearcher } from "../../domain/menu-researcher";
import type { AnthropicKey } from "../anthropic-key";
import { findPages } from "./find-pages";
import { model } from "./model";
import { readRows } from "./read-rows";

export const createMenuResearcher = ({
  MENU_RESEARCH: menuResearch,
  ANTHROPIC_API_KEY: apiKey,
}: Pick<Env, "MENU_RESEARCH"> & AnthropicKey): MenuResearcher | undefined => {
  if (menuResearch !== "true" || apiKey === undefined || apiKey === "") return undefined;
  const client = new Anthropic({ apiKey, maxRetries: 2 });
  return {
    model,
    findPages: (request, permitCall, signal) => findPages(client, request, { permitCall, signal }),
    readRows: (request, permitCall, signal) => readRows(client, request, { permitCall, signal }),
  };
};
