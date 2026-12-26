CREATE TABLE meal_feedback_settings (
  account_settings_id TEXT PRIMARY KEY REFERENCES account_settings (id),
  shows_meal_feedback INTEGER NOT NULL
);

CREATE TABLE meal_feedback_setting_changes (
  sync_write_receipt_id TEXT PRIMARY KEY REFERENCES sync_write_receipts (id),
  shows_meal_feedback INTEGER NOT NULL
);

CREATE TABLE meal_feedback_decisions (
  meal_id TEXT PRIMARY KEY REFERENCES meals (id) ON DELETE CASCADE,
  decided_at INTEGER NOT NULL
);

CREATE INDEX meal_feedback_decisions_decided_at
ON meal_feedback_decisions (decided_at);

CREATE TABLE meal_feedback_topics (
  meal_id TEXT PRIMARY KEY REFERENCES meal_feedback_decisions (meal_id) ON DELETE CASCADE,
  topic TEXT NOT NULL
);

CREATE TABLE meal_feedback_topic_nutrients (
  meal_id TEXT PRIMARY KEY REFERENCES meal_feedback_topics (meal_id) ON DELETE CASCADE,
  nutrient TEXT NOT NULL
);

CREATE TABLE meal_feedback_suggestions (
  meal_id TEXT PRIMARY KEY REFERENCES meal_feedback_topics (meal_id) ON DELETE CASCADE,
  reason TEXT NOT NULL
);

CREATE TABLE meal_feedbacks (
  meal_id TEXT PRIMARY KEY REFERENCES meal_feedback_topics (meal_id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  written_at INTEGER NOT NULL
);

-- 提供元を呼ぶ前に書く。食事を消しても24時間の回数を戻さないため、食事を指さない
CREATE TABLE meal_feedback_calls (
  id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL
);

CREATE INDEX meal_feedback_calls_started_at
ON meal_feedback_calls (started_at);

-- 食事を消しても設定を聞き直さないため、meals への外部キーを張らない
CREATE TABLE meal_feedback_setting_questions (
  meal_id TEXT PRIMARY KEY,
  asked_at INTEGER NOT NULL
);
