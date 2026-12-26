-- 覚えていること（使う人の事情や好み）と、送った文章からそれを読み取った結果。CREATE だけで、既存の表は変えない。
-- 覚えていることは、書き換えたら UPDATE し、消したら行を消す。使う人が消した文を残さないため

CREATE TABLE personal_notes (
  id TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  added_at INTEGER NOT NULL
);

CREATE TABLE personal_note_deletions (
  personal_note_id TEXT PRIMARY KEY,
  deleted_at INTEGER NOT NULL
);

-- 端末が、覚えていることを読み取ってよいと送ってきた文章。読み取った結果を見せられない古い版からの文章には行が無い
CREATE TABLE personal_note_reading_requests (
  sent_text_id TEXT PRIMARY KEY REFERENCES sent_texts (id)
);

-- 提供元を呼ぶ前に書く。途中で止まっても読み直さない
CREATE TABLE personal_note_readings (
  sent_text_id TEXT PRIMARY KEY REFERENCES personal_note_reading_requests (sent_text_id),
  started_at INTEGER NOT NULL
);

-- asked の personal_note_id は、「覚える」と答えたときに作る覚えていることの ID
CREATE TABLE personal_note_changes (
  id TEXT PRIMARY KEY,
  sent_text_id TEXT NOT NULL REFERENCES personal_note_readings (sent_text_id),
  position_in_reading INTEGER NOT NULL,
  personal_note_id TEXT NOT NULL,
  change_type TEXT NOT NULL
);

CREATE INDEX personal_note_changes_sent_text_id ON personal_note_changes (sent_text_id);

CREATE INDEX personal_note_changes_personal_note_id ON personal_note_changes (personal_note_id);

-- replaced・removed の前の文と、asked の聞いている文。答えた・元に戻した・あとから変えたら行を消す。使う人が消した文を残さないため
CREATE TABLE personal_note_change_bodies (
  personal_note_change_id TEXT PRIMARY KEY REFERENCES personal_note_changes (id),
  body TEXT NOT NULL
);

CREATE TABLE personal_note_change_settlements (
  personal_note_change_id TEXT PRIMARY KEY REFERENCES personal_note_changes (id),
  settlement TEXT NOT NULL
);
