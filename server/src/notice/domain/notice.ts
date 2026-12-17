import type { RecordId } from "../../domain/record-id";

export type Notice = IssuedNotice & { response: NoticeResponse | undefined };

export type IssuedNotice = {
  id: RecordId;
  issuedAt: Date;
  timeZone: string;
} & NoticeSubject;

export type NoticeSubject =
  | { noticeType: "missed_weight_record"; targetOn: string }
  | { noticeType: "goal_setup" };

export type NoticeResponse = { respondedAt: Date; timeZone: string };

export const noticeTypes = ["missed_weight_record", "goal_setup"] as const;

export type NoticeType = (typeof noticeTypes)[number];

export const isNoticeType = (value: string): value is NoticeType =>
  noticeTypes.some((noticeType) => noticeType === value);
