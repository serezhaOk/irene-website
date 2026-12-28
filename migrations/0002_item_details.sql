-- Vintage listing details, all optional.
ALTER TABLE items ADD COLUMN brand           TEXT NOT NULL DEFAULT '';  -- e.g. Ann Demeulemeester
ALTER TABLE items ADD COLUMN colour          TEXT NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN fit             TEXT NOT NULL DEFAULT '';  -- label size, how it fits, model height
ALTER TABLE items ADD COLUMN condition       TEXT NOT NULL DEFAULT '';  -- short grade, e.g. Very good
ALTER TABLE items ADD COLUMN condition_notes TEXT NOT NULL DEFAULT '';  -- signs of wear
