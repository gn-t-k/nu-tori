CREATE TABLE unclassified_photo_meals (
  meal_id TEXT PRIMARY KEY REFERENCES meals (id) ON DELETE CASCADE
);

CREATE TABLE photo_conversation_meals (
  meal_id TEXT PRIMARY KEY,
  sent_text_id TEXT NOT NULL REFERENCES sent_texts (id),
  eaten_at INTEGER NOT NULL,
  eaten_at_utc_offset_seconds INTEGER NOT NULL,
  entry_method TEXT NOT NULL,
  classified_at INTEGER NOT NULL
);

CREATE INDEX photo_conversation_meals_sent_text_id ON photo_conversation_meals (sent_text_id);

CREATE TABLE conversation_photos (
  id TEXT PRIMARY KEY,
  meal_id TEXT NOT NULL REFERENCES photo_conversation_meals (meal_id),
  position_in_meal INTEGER NOT NULL
);

CREATE UNIQUE INDEX conversation_photos_position ON conversation_photos (meal_id, position_in_meal);
