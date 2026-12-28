import { mentionsAmount } from "../mentions-amount";
import { type StaplePortionName, staplePortionNames, staplePortions } from "../staple-portions";

export const remembersAmount = (body: string, portion: StaplePortionName): boolean => {
  const noteBody = unifyRiceNames(body);
  if (!mentionsAmount(noteBody)) {
    return false;
  }
  const { subject, rememberedSubject } = staplePortions[portion];
  // 「焼きそばの麺」は「そばの麺」も含むので、いちばん長く合う呼び名で見る
  const [named] = staplePortionNames
    .map((name) => staplePortions[name].rememberedSubject)
    .filter((name) => noteBody.includes(name))
    .toSorted((a, b) => b.length - a.length);
  return named === undefined ? noteBody.includes(subject) : named === rememberedSubject;
};

const unifyRiceNames = (body: string): string =>
  body.replaceAll(/[朝昼夕晩夜](ご飯|ごはん)/g, "食事").replaceAll(/ごはん|白米|ライス/g, "ご飯");
