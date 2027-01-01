import type { RecordId } from "../../domain/record-id";
import type { SentText } from "./sent-text";

export type SentTextRecord = SentText & { photoIds: readonly RecordId[] };
