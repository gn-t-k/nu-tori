import { z } from "@hono/zod-openapi";
import { httpRecordKinds } from "./http-record-kinds";

export const recordKindNameSchema = z.enum(Object.keys(httpRecordKinds)).openapi("RecordKindName", {
  description:
    "サーバーが同期で扱う記録の種類の名前。応答の kind を解くのには使わない（知らない種類を読み飛ばすため、応答では文字列で持つ）",
});
