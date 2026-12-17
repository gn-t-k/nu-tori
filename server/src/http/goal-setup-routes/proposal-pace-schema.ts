import { z } from "@hono/zod-openapi";
import { proposalPaces } from "../../goal/domain/proposal-pace";

export const proposalPaceSchema = z
  .enum(proposalPaces)
  .openapi("ProposalPace", { description: "gentle・standard・hard" });
