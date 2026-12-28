import { mentionsAmount } from "../mentions-amount";
import { type StaplePortionName, staplePortionNames, staplePortions } from "../staple-portions";

export const remembersAmount = (body: string, portion: StaplePortionName): boolean => {
  const noteBody = unifyRiceNames(body);
  if (!mentionsAmount(noteBody)) {
    return false;
  }
  const { subject, rememberedSubject } = staplePortions[portion];
  const [longestNamed] = staplePortionNames
    .map((name) => staplePortions[name].rememberedSubject)
    .filter((name) => noteBody.includes(name))
    .toSorted((a, b) => b.length - a.length);
  return longestNamed === undefined
    ? noteBody.includes(subject)
    : longestNamed === rememberedSubject;
};

const unifyRiceNames = (body: string): string =>
  body.replaceAll(/[朝昼夕晩夜](ご飯|ごはん)/g, "食事").replaceAll(/ごはん|白米|ライス/g, "ご飯");
