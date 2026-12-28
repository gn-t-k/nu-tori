import { R } from "@praha/byethrow";
import { z } from "zod";
import type { DeveloperRequestError } from "../developer-request-error";
import { type ConfiguredKeys, type KeyName, listHeldKeys } from "../list-held-keys";
import {
  operationDefinitions,
  type OperationDefinition,
  type OperationsBinding,
} from "../operation-definitions";

export const handleDeveloperRequest = async (
  request: Request,
  configuredKeys: ConfiguredKeys,
  operations: OperationsBinding,
): Promise<Response> => {
  const result = await R.pipe(
    authenticate(request, configuredKeys),
    R.andThen((heldKeys) => readOperation(request, heldKeys)),
    R.andThen(({ definition, input }) => definition.run(operations, input)),
  );
  return R.isSuccess(result)
    ? Response.json(result.value)
    : Response.json({ error: result.error.message }, { status: result.error.status });
};

const authenticate = async (
  request: Request,
  configuredKeys: ConfiguredKeys,
): R.ResultAsync<KeyName[], DeveloperRequestError> => {
  if (request.method !== "POST" || new URL(request.url).pathname !== "/operations") {
    return R.fail({ status: 404, message: "POST /operations だけを受ける" });
  }
  const heldKeys = await listHeldKeys(request, configuredKeys);
  return heldKeys.length === 0
    ? R.fail({ status: 401, message: "鍵が合わない" })
    : R.succeed(heldKeys);
};

const readOperation = async (
  request: Request,
  heldKeys: readonly KeyName[],
): R.ResultAsync<{ definition: OperationDefinition; input: unknown }, DeveloperRequestError> => {
  const body = requestSchema.safeParse(await request.json().catch(() => undefined));
  if (!body.success) {
    return R.fail({ status: 400, message: "本文は { operation, input } の JSON にする" });
  }
  const { operation, input } = body.data;
  const definition = new Map(Object.entries(operationDefinitions)).get(operation);
  if (definition === undefined) {
    return R.fail({ status: 400, message: `知らない操作: ${operation}` });
  }
  return definition.allowedKeys.some((key) => heldKeys.includes(key))
    ? R.succeed({ definition, input })
    : R.fail({ status: 403, message: `この鍵では ${operation} をできない` });
};

const requestSchema = z.object({ operation: z.string(), input: z.unknown() });
