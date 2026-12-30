import { env } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import type { RegisterAnswer } from "../domain/registration";
import type { CheckedRegistration } from "../durable-object/save-registration";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createSource } from "./create-source";

type MenuToRegister = {
  shop: string;
  calledNames?: string[];
  url: string;
  contentHash?: string;
  kcal: number;
  check?: CheckedRegistration["check"];
};

export const registerMenu = async ({
  shop,
  calledNames = [],
  url,
  contentHash = "0".repeat(64),
  kcal,
  check = createAcceptedCheck(kcal),
}: MenuToRegister): Promise<RegisterAnswer> => {
  const source = createSource(url);
  return getCatalogDurableObject(env).register({
    shop,
    calledNames,
    ...source,
    isReplacement: false,
    contentHash,
    passedHosts: [],
    startedAt: new Date(),
    check,
  });
};

export const readContentHash = async (shop: string, url: string): Promise<string> => {
  const answer = await exports.DeveloperOperations.readSource({ shop, ...createSource(url) });
  if (answer.result === "refused") throw new Error(`表を取れない: ${answer.failure.reason}`);
  return answer.contentHash;
};

const createAcceptedCheck = (kcal: number): CheckedRegistration["check"] => ({
  result: "accepted",
  items: [
    {
      section: null,
      name: "見本丼",
      sizes: [
        {
          size: null,
          kcal,
          protein: null,
          fat: null,
          carbohydrate: null,
          salt: null,
          others: [],
        },
      ],
    },
  ],
  rejectedRows: [],
  unreadRows: { count: 0, examples: [] },
  unreadLines: [],
  tableDate: null,
  hasNotePer100: false,
});
