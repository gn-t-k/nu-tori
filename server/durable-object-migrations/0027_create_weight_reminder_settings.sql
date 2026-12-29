CREATE TABLE weight_reminder_settings (
  account_settings_id TEXT PRIMARY KEY REFERENCES account_settings (id),
  reminds_weight INTEGER NOT NULL
);

CREATE TABLE weight_reminder_setting_changes (
  sync_write_receipt_id TEXT PRIMARY KEY REFERENCES sync_write_receipts (id),
  reminds_weight INTEGER NOT NULL
);
