CREATE TABLE amount_questions (
  meal_id TEXT PRIMARY KEY REFERENCES meals (id) ON DELETE CASCADE,
  ingredient_id TEXT NOT NULL,
  portion TEXT NOT NULL,
  serving_count INTEGER NOT NULL,
  estimated_grams REAL NOT NULL,
  asked_at INTEGER NOT NULL
);

CREATE INDEX amount_questions_asked_at ON amount_questions (asked_at);

CREATE TABLE amount_question_answers (
  meal_id TEXT PRIMARY KEY REFERENCES amount_questions (meal_id) ON DELETE CASCADE,
  grams REAL NOT NULL,
  answered_at INTEGER NOT NULL
);

CREATE TABLE amount_question_remembered_notes (
  meal_id TEXT PRIMARY KEY REFERENCES amount_question_answers (meal_id) ON DELETE CASCADE,
  personal_note_id TEXT NOT NULL
);

CREATE TABLE amount_question_asks (
  asked_at INTEGER PRIMARY KEY
);

CREATE TABLE amount_question_remembered_portions (
  portion TEXT PRIMARY KEY
);
