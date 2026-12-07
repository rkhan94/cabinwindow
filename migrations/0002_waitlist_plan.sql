-- Which proposed plan a person says they'd pick (optional): free, plus, pro, unsure, or blank.
ALTER TABLE waitlist ADD COLUMN plan TEXT NOT NULL DEFAULT '';
