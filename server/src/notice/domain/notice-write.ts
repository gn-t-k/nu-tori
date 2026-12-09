import type { RecordId } from "../../domain/record-id";
import type { NoticeResponse } from "./notice";

export type NoticeWrite = { id: RecordId } & (
  | {
      type: "create_notice";
      notice: {
        id: RecordId;
        noticeType: string;
        issuedAt: Date;
        timeZone: string;
        targetOn: string | undefined;
      };
    }
  | { type: "respond_notice"; noticeId: RecordId; response: NoticeResponse }
);

export const noticeWriteTypes: readonly string[] = Object.keys({
  create_notice: true,
  respond_notice: true,
} satisfies Record<NoticeWrite["type"], true>);
