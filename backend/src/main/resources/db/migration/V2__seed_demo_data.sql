-- Demo data so the app is usable straight away. Change these to fit your own business.
INSERT INTO services (name, description, duration_minutes, price) VALUES
    ('Haircut', 'Wash, cut and style', 30, 1500.00),
    ('Hair colouring', 'Full colour with consultation', 90, 6500.00),
    ('Beard trim', 'Shape and tidy', 15, 600.00);

INSERT INTO staff (name, title) VALUES
    ('Nadeesha Perera', 'Senior stylist'),
    ('Kasun Silva', 'Barber');

-- Both staff work Monday to Saturday, 9:00 to 17:00.
INSERT INTO working_hours (staff_id, day_of_week, start_time, end_time)
SELECT s.id, d, TIME '09:00', TIME '17:00'
FROM staff s CROSS JOIN generate_series(1, 6) AS d;
