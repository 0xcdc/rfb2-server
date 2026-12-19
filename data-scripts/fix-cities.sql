-- Pre-check: should return 0 rows
SELECT id, `name`, break_out, in_king_county, `location`
FROM city
WHERE `name` IN ('Riverton', 'Wilderness Rim', 'Riverbend');

START TRANSACTION;

UPDATE city
SET `name` = 'Riverton',
    `location` = JSON_OBJECT('lat', 47.4947, 'lng', -122.3111)
WHERE id = 65;

UPDATE city
SET `name` = 'Wilderness Rim',
    `location` = JSON_OBJECT('lat', 47.4464, 'lng', -121.7692)
WHERE id = 88;

-- Optional: fix the Riverband spelling typo while you're in there
UPDATE city
SET `name` = 'Riverbend'
WHERE id = 66;

-- Verify before committing
SELECT id, `name`, break_out, in_king_county, `location`
FROM city
WHERE id IN (65, 66, 88)
ORDER BY id;

COMMIT;
