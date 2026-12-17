import type { z } from "@hono/zod-openapi";
import type { SyncWrite } from "../../domain/sync-write";

// 書き込みの並び、OpenAPI の部品、取りに行く変更の kind は、この表から導く。メソッドの書き方は、型の違う種類を1つの型で扱うため（引数を双変にする）
export type HttpRecordKind<
  TValue = unknown,
  TWriteSchema extends WriteSchema = WriteSchema,
  TRecordSchema extends RecordSchema = RecordSchema,
> = {
  writes: HttpKindWrites<TWriteSchema> | undefined;
  recordSchema: TRecordSchema;
  toRecord(value: TValue, recordId: string): z.input<TRecordSchema>;
};

type RecordSchema = z.ZodObject | z.ZodDiscriminatedUnion<z.ZodObject[]>;

type WriteSchema = z.ZodObject<{ type: z.ZodLiteral<string> }>;

type HttpKindWrites<TWriteSchema extends WriteSchema> = {
  schemas: readonly TWriteSchema[];
  toWrite(write: z.infer<TWriteSchema>): SyncWrite;
};
