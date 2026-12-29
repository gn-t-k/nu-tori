import { R } from "@praha/byethrow";
import type { WorkerEntrypoint } from "cloudflare:workers";
import { z } from "zod";
import type { DeveloperOperations } from "../src";
import type { MenuRow } from "../src/domain/menu-row";
import type { SourceRequest } from "../src/domain/registration";
import { normalizeUnits } from "../src/domain/normalize-units";
import { nutrientUnits } from "../src/domain/search-answer";
import { isSharedDomain } from "../src/domain/is-shared-domain";
import { isShopName } from "../src/domain/is-shop-name";
import { parseDomain } from "../src/domain/parse-domain";
import { parseOfficialUrl } from "../src/domain/parse-official-url";
import type { DeveloperRequestError } from "./developer-request-error";
import type { KeyName } from "./list-held-keys";

export type OperationsBinding = Service<typeof DeveloperOperations>;

export type OperationDefinition = {
  allowedKeys: readonly KeyName[];
  run: (
    operations: OperationsBinding,
    input: unknown,
  ) => R.ResultAsync<OperationAnswer, DeveloperRequestError>;
};

type OperationName = Exclude<keyof DeveloperOperations, keyof WorkerEntrypoint>;
type OperationAnswer = Awaited<ReturnType<DeveloperOperations[OperationName]>>;

const define = <Schema extends z.ZodType>(definition: {
  allowedKeys: readonly KeyName[];
  input: Schema;
  run: (operations: OperationsBinding, input: z.output<Schema>) => Promise<OperationAnswer>;
}): OperationDefinition => ({
  allowedKeys: definition.allowedKeys,
  run: async (operations, input) => {
    const parsed = definition.input.safeParse(input);
    return parsed.success
      ? R.succeed(await definition.run(operations, parsed.data))
      : R.fail({ status: 400, message: z.prettifyError(parsed.error) });
  },
});

const maximumRowCount = 5000;
const maximumCalledNameCount = 20;
const maximumDomainCount = 20;
const maximumOtherNutrientCount = 50;
const maximumTextLength = 200;
const maximumDomainLength = 253;
const maximumUrlLength = 2000;

const shop = z.string().refine(isShopName, "店の名前として読めない");
const domain = z
  .string()
  .max(maximumDomainLength)
  .transform((text, context) => {
    const parsed = parseDomain(text);
    if (parsed !== undefined) return parsed;
    context.addIssue({ code: "custom", message: "ドメインとして読めない" });
    return z.NEVER;
  });
const officialDomain = domain.refine(
  (official) => !isSharedDomain(official),
  "店のドメインではない（広すぎるか、だれでもページを作れる所）",
);
const target = z.discriminatedUnion("scope", [
  z.strictObject({ scope: z.literal("service") }),
  z.strictObject({ scope: z.literal("domain"), domain }),
  z.strictObject({ scope: z.literal("shop"), shop }),
]);
const targetInput = z.strictObject({ target });
const shopInput = z.strictObject({ shop });

const requestFields = {
  shop,
  domains: z
    .tuple([officialDomain], officialDomain)
    .refine((domains) => domains.length <= maximumDomainCount, {
      message: `公式のドメインは${maximumDomainCount}個まで`,
    }),
  url: z.string().max(maximumUrlLength),
};
const text = z.string().max(maximumTextLength);
const amount = z.number();
const unit = z.enum(nutrientUnits);
const unitInAnyCharacters = z
  .string()
  .max(maximumTextLength)
  .transform((written) => unit.safeParse(written).data ?? normalizeUnits(written))
  .pipe(unit);
const row = z.strictObject({
  section: text.nullable(),
  name: text,
  size: text.nullable(),
  kcal: amount,
  protein: amount.nullable(),
  fat: amount.nullable(),
  carbohydrate: amount.nullable(),
  salt: amount.nullable(),
  others: z
    .array(z.strictObject({ nutrient: text, amount, unit: unitInAnyCharacters }))
    .max(maximumOtherNutrientCount),
}) satisfies z.ZodType<MenuRow>;

const readOfficialUrl = <Fields extends { url: string; domains: SourceRequest["domains"] }>(
  fields: Fields,
  context: z.core.$RefinementCtx,
): Omit<Fields, "url"> & Pick<SourceRequest, "url"> => {
  const url = parseOfficialUrl(fields.url, fields);
  if (url !== undefined) return { ...fields, url };
  context.addIssue({
    code: "custom",
    path: ["url"],
    message: "公式のドメインの https の URL ではない",
  });
  return z.NEVER;
};

const sourceInput = z.strictObject(requestFields).transform(readOfficialUrl);
const registrationInput = z
  .strictObject({
    ...requestFields,
    calledNames: z.array(shop).max(maximumCalledNameCount),
    isReplacement: z.boolean().default(false),
    contentHash: z.string().regex(/^[\da-f]{64}$/u),
    rows: z.tuple([row], row).refine((rows) => rows.length <= maximumRowCount, {
      message: `行は${maximumRowCount}行まで`,
    }),
  })
  .transform(readOfficialUrl);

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
  retract: define({
    allowedKeys: stopping,
    input: shopInput,
    run: (operations, input) => operations.retract(input.shop),
  }),
  previewRetraction: define({
    allowedKeys: stopping,
    input: shopInput,
    run: (operations, input) => operations.previewRetraction(input.shop),
  }),
  status: define({
    allowedKeys: stopping,
    input: z.strictObject({}),
    run: (operations) => operations.status(),
  }),
  resume: define({
    allowedKeys: growing,
    input: targetInput,
    run: (operations, input) => operations.resume(input.target),
  }),
  readSource: define({
    allowedKeys: growing,
    input: sourceInput,
    run: (operations, input) => operations.readSource(input),
  }),
  register: define({
    allowedKeys: growing,
    input: registrationInput,
    run: (operations, input) => operations.register(input),
  }),
  forgetName: define({
    allowedKeys: growing,
    input: z.strictObject({ name: shop }),
    run: (operations, input) => operations.forgetName(input.name),
  }),
};
