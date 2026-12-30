-- 要求の控えから、子の表（版 30）に移した列を落とす（#1513）。
-- 0014 と同じく「足すだけ」の決まりから外れる（#1513 の「移行の決まりの例外」）。
-- 写すトリガーを落とせば、列は索引・UNIQUE・外部キー・CHECK・ビューのどれにも使われていないので、表を作り直さずに DROP COLUMN で落とせる

DROP TRIGGER sync_request_logs_copy_to_children;

ALTER TABLE sync_request_logs DROP COLUMN device_id;
ALTER TABLE sync_request_logs DROP COLUMN time_zone;
ALTER TABLE sync_request_logs DROP COLUMN app_version;
ALTER TABLE sync_request_logs DROP COLUMN os_version;
ALTER TABLE sync_request_logs DROP COLUMN pending_write_count;
ALTER TABLE sync_request_logs DROP COLUMN oldest_pending_write_age_seconds;
ALTER TABLE sync_request_logs DROP COLUMN pending_photo_count;
