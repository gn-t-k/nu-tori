import { R } from "@praha/byethrow";
import type { WorkerEntrypoint } from "cloudflare:workers";
import { z } from "zod";
import type { DeveloperOperations } from "../src";
import type { StopChange, StopPreview } from "../src/domain/stop-target";
import { isShopName } from "../src/domain/is-shop-name";
import { normalizeDomain } from "../src/domain/normalize-domain";
import type { DeveloperRequestError } from "./developer-request-error";
import type { KeyName } from "./list-held-keys";

export type OperationsBinding = Service<typeof DeveloperOperations>;

export type OperationDefinition = {
  // どれか1つを持っていればよい
  allowedKeys: readonly KeyName[];
  run: (
    operations: OperationsBinding,
    input: unknown,
  ) => R.ResultAsync<StopPreview | StopChange, DeveloperRequestError>;
};

// DeveloperOperations に操作を足したら、下の表に足すまで型検査が通らない
type OperationName = Exclude<keyof DeveloperOperations, keyof WorkerEntrypoint>;

const define = <Schema extends z.ZodType>(definition: {
  allowedKeys: readonly KeyName[];
  input: Schema;
  run: (
    operations: OperationsBinding,
    input: z.output<Schema>,
  ) => Promise<StopPreview | StopChange>;
}): OperationDefinition => ({
  allowedKeys: definition.allowedKeys,
  run: async (operations, input) => {
    const parsed = definition.input.safeParse(input);
    return parsed.success
      ? R.succeed(await definition.run(operations, parsed.data))
      : R.fail({ status: 400, message: z.prettifyError(parsed.error) });
  },
});

const shop = z.string().refine(isShopName, "店の名前として読めない");
const domain = z
  .string()
  .transform(normalizeDomain)
  .refine((name) => /^[^.]+(?:\.[^.]+)+$/u.test(name), "ドメインとして読めない");
const target = z.discriminatedUnion("scope", [
  z.strictObject({ scope: z.literal("service") }),
  z.strictObject({ scope: z.literal("domain"), domain }),
  z.strictObject({ scope: z.literal("shop"), shop }),
]);
const targetInput = z.strictObject({ target });
const shopInput = z.strictObject({ shop });

const stopping = ["stop", "grow"] as const;
const growing = ["grow"] as const;

export const operationDefinitions: Record<OperationName, OperationDefinition> = {
  stop: define({
    allowedKeys: stopping,
    input: targetInput,
    run: (operations, input) => operations.stop(input.target, "operator"),
  }),
  erase: define({
    allowedKeys: stopping,
    input: shopInput,
    run: (operations, input) => operations.erase(input.shop),
  }),
  previewStop: define({
    allowedKeys: stopping,
    input: targetInput,
    run: (operations, input) => operations.previewStop(input.target),
  }),
  resume: define({
    allowedKeys: growing,
    input: targetInput,
    run: (operations, input) => operations.resume(input.target),
  }),
};
