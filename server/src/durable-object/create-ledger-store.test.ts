import { env, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test } from "vitest";
import { generateRecordId } from "../domain/record-id";
import type { RecordType } from "../domain/record-type";
import type { LedgerStore } from "../domain/sync-ledger/ledger-store";
import { createLedgerStore } from "./create-ledger-store";
import { durableObjectTables } from "./durable-object-tables";
import { durableObjectFactory } from "./testing/durable-object-factory";

const weight1 = generateRecordId();
const settings1 = generateRecordId();

type Seed = (factory: ReturnType<typeof durableObjectFactory>) => Promise<void>;

const withStore = <T>(seed: Seed, read: (store: LedgerStore<RecordType>) => T): Promise<T> =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), async (_, state) => {
    await seed(durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables })));
    return read(createLedgerStore(state.storage));
  });

describe("帳簿の置き場", () => {
  describe("ある時刻よりあとの書き込みの控えを数えるとき", () => {
    let seed: Seed;
    beforeEach(() => {
      seed = async (factory) => {
        const logAt = async (receivedAt: string) => {
          const log = await factory.syncRequestLogs.create({ receivedAt: new Date(receivedAt) });
          await factory.syncPushLogs.create({ syncRequestLogId: log.id });
          return log.id;
        };
        const atBoundary = await logAt("2026-06-01T12:00:00.000Z");
        const afterBoundary = await logAt("2026-06-01T12:00:00.001Z");
        await factory.syncWriteReceipts.create({ syncRequestLogId: atBoundary });
        await factory.syncWriteReceipts.create({
          syncRequestLogId: afterBoundary,
          positionInRequest: 0,
        });
        await factory.syncWriteReceipts.create({
          syncRequestLogId: afterBoundary,
          positionInRequest: 1,
          result: "rejected",
        });
      };
    });

    test("その時刻よりあとに届いた要求の控えだけを、結果によらず数えること", async () => {
      expect(
        await withStore(seed, (store) =>
          store.countWriteReceiptsAfter(new Date("2026-06-01T12:00:00.000Z")),
        ),
      ).toBe(2);
    });
  });

  describe("書き込みの控えが1つも無いとき", () => {
    test("0 と数えること", async () => {
      expect(
        await withStore(
          async () => {},
          (store) => store.countWriteReceiptsAfter(new Date(0)),
        ),
      ).toBe(0);
    });
  });

  describe("書き込みの結果を読むとき", () => {
    describe("拒んだ書き込みのとき", () => {
      let seed: Seed;
      beforeEach(() => {
        seed = async (factory) => {
          const receipt = await factory.syncWriteReceipts.create({
            id: "write-1",
            result: "rejected",
          });
          await factory.syncWriteRejections.create({
            syncWriteReceiptId: receipt.id,
            reason: "version_too_low",
          });
        };
      });

      test("理由を含めて読むこと", async () => {
        const receipt = await withStore(seed, (store) => store.findWriteReceipt("write-1"));
        expect(receipt?.outcome).toEqual({ result: "rejected", reason: "version_too_low" });
      });
    });

    describe("受け付けた書き込みのとき", () => {
      let seed: Seed;
      beforeEach(() => {
        seed = async (factory) => {
          await factory.syncWriteReceipts.create({ id: "write-1", result: "kept_corrected" });
        };
      });

      test("結果だけを読むこと", async () => {
        const receipt = await withStore(seed, (store) => store.findWriteReceipt("write-1"));
        expect(receipt?.outcome).toEqual({ result: "kept_corrected" });
      });
    });
  });

  describe("書き込みの控えと結ばない変更を書くとき", () => {
    let rows: { recordChanges: unknown[]; links: unknown[] };
    beforeEach(async () => {
      rows = await runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), (_, state) => {
        createLedgerStore(state.storage).insertRecordChange({
          recordType: "weight_record",
          recordId: weight1,
          writeId: undefined,
        });
        return {
          recordChanges: state.storage.sql
            .exec("SELECT sequence, record_type, record_id FROM record_changes")
            .toArray(),
          links: state.storage.sql.exec("SELECT * FROM sync_write_record_changes").toArray(),
        };
      });
    });

    test("変更の並びに書き、控えとのつなぎを書かないこと", () => {
      expect(rows).toEqual({
        recordChanges: [{ sequence: 1, record_type: "weight_record", record_id: weight1 }],
        links: [],
      });
    });
  });

  describe("記録ごとの最後の変更を読むとき", () => {
    let seed: Seed;
    beforeEach(() => {
      seed = async (factory) => {
        await factory.recordChanges.create([
          { sequence: 1, recordType: "weight_record", recordId: weight1 },
          { sequence: 2, recordType: "account_settings", recordId: settings1 },
          { sequence: 3, recordType: "weight_record", recordId: weight1 },
        ]);
      };
    });

    test("記録ごとに最後の変更を、順番に読むこと", async () => {
      const changes = await withStore(seed, (store) => store.findLatestChangePerRecord(0, 10));
      expect(changes).toEqual([
        { sequence: 2, recordType: "account_settings", recordId: settings1 },
        { sequence: 3, recordType: "weight_record", recordId: weight1 },
      ]);
    });

    test("指定した番号より後の変更だけを、件数の上限まで読むこと", async () => {
      const changes = await withStore(seed, (store) => store.findLatestChangePerRecord(1, 1));
      expect(changes).toEqual([
        { sequence: 2, recordType: "account_settings", recordId: settings1 },
      ]);
    });

    test("選んだ種類だけを、最後の変更が新しい順に読むこと", async () => {
      const read = await withStore(seed, (store) => ({
        both: store.findNewestChangePerRecordOfTypes(
          ["weight_record", "account_settings"],
          undefined,
          10,
        ),
        one: store.findNewestChangePerRecordOfTypes(["account_settings"], undefined, 10),
        none: store.findNewestChangePerRecordOfTypes([], undefined, 10),
      }));
      expect(read).toEqual({
        both: [
          { sequence: 3, recordType: "weight_record", recordId: weight1 },
          { sequence: 2, recordType: "account_settings", recordId: settings1 },
        ],
        one: [{ sequence: 2, recordType: "account_settings", recordId: settings1 }],
        none: [],
      });
    });

    test("指定した番号より前に最後の変更がある記録だけを読み、あとで変わった記録の古い変更を返さないこと", async () => {
      const changes = await withStore(seed, (store) =>
        store.findNewestChangePerRecordOfTypes(["weight_record", "account_settings"], 3, 10),
      );
      expect(changes).toEqual([
        { sequence: 2, recordType: "account_settings", recordId: settings1 },
      ]);
    });

    test("いちばん新しい通し番号を読むこと", async () => {
      expect(await withStore(seed, (store) => store.findNewestSequence())).toBe(3);
    });
  });

  describe("変更が1つも無いとき", () => {
    test("いちばん新しい通し番号を 0 と読むこと", async () => {
      expect(
        await withStore(
          async () => {},
          (store) => store.findNewestSequence(),
        ),
      ).toBe(0);
    });
  });

  describe("書き込みによる変更のあいだに、書き込みによらない変更があるとき", () => {
    let seed: Seed;
    beforeEach(() => {
      seed = async (factory) => {
        const writeAt = async (sequence: number, receivedAt: string) => {
          const log = await factory.syncRequestLogs.create({ receivedAt: new Date(receivedAt) });
          await factory.syncPushLogs.create({ syncRequestLogId: log.id });
          const receipt = await factory.syncWriteReceipts.create({ syncRequestLogId: log.id });
          await factory.recordChanges.create({ sequence });
          await factory.syncWriteRecordChanges.create({
            recordChangeSequence: sequence,
            syncWriteReceiptId: receipt.id,
          });
        };
        await writeAt(1, "2026-06-01T12:00:00.000Z");
        await factory.recordChanges.create({ sequence: 2 });
        await writeAt(3, "2026-06-03T12:00:00.000Z");
        await factory.recordChanges.create({ sequence: 4 });
      };
    });

    test("指定した番号から先で、最初の書き込みが届いた時刻を読むこと", async () => {
      const read = await withStore(seed, (store) =>
        [1, 2, 3, 4].map((sequence) => store.findReceivedAtOfFirstWrittenChangeFrom(sequence)),
      );
      expect(read).toEqual([
        new Date("2026-06-01T12:00:00.000Z"),
        new Date("2026-06-03T12:00:00.000Z"),
        new Date("2026-06-03T12:00:00.000Z"),
        undefined,
      ]);
    });
  });
});
