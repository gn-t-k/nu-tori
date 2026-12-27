CREATE TABLE personal_note_reading_settings (
  account_settings_id TEXT PRIMARY KEY REFERENCES account_settings (id),
  remembers_from_conversation INTEGER NOT NULL
);

CREATE TABLE personal_note_reading_setting_changes (
  sync_write_receipt_id TEXT PRIMARY KEY REFERENCES sync_write_receipts (id),
  remembers_from_conversation INTEGER NOT NULL
);
