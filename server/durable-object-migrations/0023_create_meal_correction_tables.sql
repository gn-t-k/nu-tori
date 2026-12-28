CREATE TABLE meal_correction_requests (
  sent_text_id TEXT PRIMARY KEY REFERENCES sent_texts (id)
);

CREATE TABLE ai_utterance_meal_corrections (
  ai_utterance_id TEXT NOT NULL REFERENCES ai_utterances (reply_generation_id),
  position_in_utterance INTEGER NOT NULL,
  correction_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  target_name TEXT NOT NULL,
  PRIMARY KEY (ai_utterance_id, position_in_utterance)
);

CREATE TABLE ai_utterance_meal_correction_quantities (
  ai_utterance_id TEXT NOT NULL,
  position_in_utterance INTEGER NOT NULL,
  unit TEXT NOT NULL,
  from_quantity REAL NOT NULL,
  to_quantity REAL NOT NULL,
  PRIMARY KEY (ai_utterance_id, position_in_utterance),
  FOREIGN KEY (ai_utterance_id, position_in_utterance)
    REFERENCES ai_utterance_meal_corrections (ai_utterance_id, position_in_utterance)
);

CREATE TABLE ai_utterance_meal_correction_names (
  ai_utterance_id TEXT NOT NULL,
  position_in_utterance INTEGER NOT NULL,
  to_name TEXT NOT NULL,
  PRIMARY KEY (ai_utterance_id, position_in_utterance),
  FOREIGN KEY (ai_utterance_id, position_in_utterance)
    REFERENCES ai_utterance_meal_corrections (ai_utterance_id, position_in_utterance)
);
