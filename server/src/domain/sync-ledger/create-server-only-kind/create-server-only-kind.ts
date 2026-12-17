import type { RecordId } from "../../record-id";
import type { KindFollows, RecordKind } from "../record-kind";

export const createServerOnlyKind = <
  TName extends string,
  TValue,
  TSourceName extends string = never,
>(
  kind: {
    name: TName;
    follows?: KindFollows<TSourceName>;
    find: (recordId: RecordId) => TValue | undefined;
  } & (
    | { whenGone: "never" | "absence" }
    | {
        whenGone: "deletion_mark";
        parent: {
          exists: (recordId: RecordId) => boolean;
          hasDeletion: (recordId: RecordId) => boolean;
        };
      }
  ),
): RecordKind<TName, never, TValue, never, TSourceName> => ({
  name: kind.name,
  writes: undefined,
  follows: kind.follows,
  whenGone: kind.whenGone,
  readCurrent: (recordId) => {
    if (kind.whenGone === "deletion_mark" && !kind.parent.exists(recordId)) {
      return kind.parent.hasDeletion(recordId) ? { status: "deleted" } : { status: "absent" };
    }
    const value = kind.find(recordId);
    return value === undefined ? { status: "absent" } : { status: "value", value };
  },
});
