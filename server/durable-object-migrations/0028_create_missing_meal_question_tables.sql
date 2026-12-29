CREATE TABLE missing_meal_questions (
  id TEXT PRIMARY KEY,
  slot TEXT NOT NULL UNIQUE,
  asked_on TEXT NOT NULL,
  missing_day_count INTEGER NOT NULL
);

CREATE TABLE missing_meal_question_answers (
  question_id TEXT PRIMARY KEY REFERENCES missing_meal_questions (id),
  answer TEXT NOT NULL,
  answered_at INTEGER NOT NULL
);
