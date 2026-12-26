CREATE TABLE meal_feedback_settings (
  account_settings_id TEXT PRIMARY KEY REFERENCES account_settings (id),
  shows_meal_feedback INTEGER NOT NULL
);

CREATE TABLE meal_feedback_setting_changes (
  sync_write_receipt_id TEXT PRIMARY KEY REFERENCES sync_write_receipts (id),
  shows_meal_feedback INTEGER NOT NULL
);
