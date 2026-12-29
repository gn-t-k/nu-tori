INSERT INTO record_changes (record_type, record_id)
SELECT 'usual_meal_times', '00000000-0000-0000-0000-000000000000'
WHERE EXISTS (SELECT 1 FROM meals);
