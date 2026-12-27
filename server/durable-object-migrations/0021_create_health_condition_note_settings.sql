CREATE TABLE health_condition_note_settings (
  account_settings_id TEXT PRIMARY KEY REFERENCES account_settings (id),
  remembers_health_conditions INTEGER NOT NULL
);

CREATE TABLE health_condition_note_setting_changes (
  sync_write_receipt_id TEXT PRIMARY KEY REFERENCES sync_write_receipts (id),
  remembers_health_conditions INTEGER NOT NULL
);
