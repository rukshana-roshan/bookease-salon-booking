-- More sample data, matching the website's photos and the browser demo.
INSERT INTO services (name, description, duration_minutes, price) VALUES
    ('Keratin treatment', 'Smoothing treatment for frizz-free hair', 120, 14500.00),
    ('Kids'' haircut', 'For under-12s', 30, 900.00);

INSERT INTO staff (name, title) VALUES ('Hiruni Jayawardena', 'Colour specialist');

-- Hiruni works Tuesday to Saturday, 9:00 to 16:00.
INSERT INTO working_hours (staff_id, day_of_week, start_time, end_time)
SELECT s.id, d, TIME '09:00', TIME '16:00'
FROM staff s CROSS JOIN generate_series(2, 6) AS d
WHERE s.name = 'Hiruni Jayawardena';
