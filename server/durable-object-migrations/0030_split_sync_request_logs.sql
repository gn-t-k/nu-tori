-- 要求の控えの、端末だけの欄とタイムゾーンを、子の表に写す（#1513）。親の列は、1つ前の版のコードが読み書きするので残す

CREATE TABLE sync_device_request_logs (
  sync_request_log_id TEXT PRIMARY KEY REFERENCES sync_request_logs (id),
  device_id TEXT NOT NULL,
  app_version TEXT NOT NULL,
  os_version TEXT NOT NULL,
  pending_write_count INTEGER NOT NULL,
  oldest_pending_write_age_seconds INTEGER,
  pending_photo_count INTEGER NOT NULL
);

CREATE TABLE sync_request_time_zones (
  sync_request_log_id TEXT PRIMARY KEY REFERENCES sync_request_logs (id),
  time_zone TEXT NOT NULL
);

INSERT INTO sync_device_request_logs (
  sync_request_log_id, device_id, app_version, os_version,
  pending_write_count, oldest_pending_write_age_seconds, pending_photo_count
)
SELECT id, device_id, app_version, os_version,
  pending_write_count, oldest_pending_write_age_seconds, pending_photo_count
FROM sync_request_logs;

INSERT INTO sync_request_time_zones (sync_request_log_id, time_zone)
SELECT id, time_zone FROM sync_request_logs;
