export const rejectionReasons = [
  "out_of_range",
  "invalid_time_zone",
  "version_too_low",
  "record_not_found",
  "record_before_started_on",
  "invalid_entry_method",
  "duplicate_photo_ids",
  "photo_already_used",
  "sent_text_already_used",
  "invalid_notice_type",
  "invalid_target_on",
  "ingredients_replaced",
  "last_ingredient",
  "awaiting_estimation",
  "not_classified_as_meal",
  "reply_not_failed",
  "source_changed",
  "retried_too_often",
] as const;

export type RejectionReason = (typeof rejectionReasons)[number];
