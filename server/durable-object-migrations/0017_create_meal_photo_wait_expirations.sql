CREATE TABLE meal_photo_wait_expirations (
  meal_id TEXT PRIMARY KEY REFERENCES meals (id) ON DELETE CASCADE
);
