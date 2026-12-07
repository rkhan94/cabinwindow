-- The waitlist stores exactly three things: email, home airport, and when they joined.
CREATE TABLE waitlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  airport TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
