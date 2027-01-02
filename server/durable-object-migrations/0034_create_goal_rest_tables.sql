CREATE TABLE goal_rests (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  goal_id TEXT NOT NULL REFERENCES weight_change_goals (goal_id),
  started_on TEXT NOT NULL,
  days INTEGER NOT NULL,
  energy_kcal INTEGER NOT NULL,
  protein_g INTEGER NOT NULL,
  fat_g INTEGER NOT NULL,
  carbohydrate_g INTEGER NOT NULL,
  decided_at INTEGER NOT NULL,
  time_zone TEXT NOT NULL
);

CREATE UNIQUE INDEX goal_rests_request_id ON goal_rests (request_id);

CREATE INDEX goal_rests_goal_id ON goal_rests (goal_id);

CREATE TABLE goal_rest_endings (
  goal_rest_id TEXT PRIMARY KEY REFERENCES goal_rests (id),
  ended_on TEXT NOT NULL,
  ended_at INTEGER NOT NULL,
  time_zone TEXT NOT NULL
);
