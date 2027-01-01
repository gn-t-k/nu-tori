import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { type RecordId, recordIdSchema } from "../../src/domain/record-id";
import { serverDirectory } from "../server-directory";

export const evalPhotos = {
  calorieMenu: {
    id: recordIdSchema.parse("7d1c2a4e-3b5f-4c8a-9e6d-0000000f0001"),
    path: "evals/photos/calorie-menu.jpg",
    contents:
      "「ファミリーキッチン こだち」のメニュー。チーズインハンバーグ 912 kcal、和風おろしハンバーグ 648 kcal、若鶏のグリル ガーリックソース 702 kcal、ミックスグリル 1186 kcal、サーロインステーキ 150g 742 kcal、ミートソーススパゲッティ 756 kcal、カルボナーラ 1042 kcal、えびとほうれん草のドリア 688 kcal、蒸し鶏のサラダ 268 kcal、コブサラダ 452 kcal、ライス 269 kcal、ライス（小）168 kcal、パン 221 kcal、コーンスープ 118 kcal",
  },
  blackboardMenu: {
    id: recordIdSchema.parse("7d1c2a4e-3b5f-4c8a-9e6d-0000000f0002"),
    path: "evals/photos/blackboard-menu.jpg",
    contents:
      "「本日のおすすめ」の黒板。カロリーは書かれていない。ぶり刺し、〆さば、牡蠣フライ（五個）、豚の角煮、だし巻き玉子、揚げ出し豆腐、もつ煮込み、焼き鳥盛り（五本）、ささみ梅しそ焼き、ポテトフライ、ほっけ開き、焼きおにぎり、鶏ぞうすい、シーザーサラダ",
  },
  oyakodon: {
    id: recordIdSchema.parse("7d1c2a4e-3b5f-4c8a-9e6d-0000000f0003"),
    path: "e2e/photos/oyakodon.jpg",
    contents: "親子丼の定食。小鉢の豆腐と汁物が付いている",
  },
} as const satisfies Record<string, { id: RecordId; path: string; contents: string }>;

export type EvalPhotoName = keyof typeof evalPhotos;

export const evalPhotoNameSchema = z.enum(["calorieMenu", "blackboardMenu", "oyakodon"]);

export const findEvalPhotos = (photoIds: readonly RecordId[]) =>
  Object.values(evalPhotos).filter(({ id }) => photoIds.includes(id));

export const readEvalPhoto = (photo: { path: string }): ArrayBuffer =>
  Uint8Array.from(readFileSync(path.join(serverDirectory, photo.path))).buffer;
