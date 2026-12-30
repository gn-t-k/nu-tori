-- 要求の控えの、端末だけの欄とタイムゾーンを、子の表に分ける（#1513）。
-- 0014 と同じく「足すだけ」の決まりから外れ、写したあとの列を落とす（#1513 の Schema changes の「移行の決まりの例外」）。
-- 落とす列は索引・UNIQUE・外部キー・CHECK・トリガー・ビューのどれにも使われていないので、表を作り直さずに DROP COLUMN で落とせる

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

ALTER TABLE sync_request_logs DROP COLUMN device_id;
ALTER TABLE sync_request_logs DROP COLUMN time_zone;
ALTER TABLE sync_request_logs DROP COLUMN app_version;
ALTER TABLE sync_request_logs DROP COLUMN os_version;
ALTER TABLE sync_request_logs DROP COLUMN pending_write_count;
ALTER TABLE sync_request_logs DROP COLUMN oldest_pending_write_age_seconds;
ALTER TABLE sync_request_logs DROP COLUMN pending_photo_count;
