-- Walk-in customers added by the salon may not have an email address.
-- (UNIQUE still applies; PostgreSQL allows many NULLs in a unique column.)
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

-- Keep the price a customer was quoted, even if the service price changes later.
ALTER TABLE bookings ADD COLUMN price NUMERIC(10,2);
UPDATE bookings b SET price = s.price FROM services s WHERE s.id = b.service_id;
ALTER TABLE bookings ALTER COLUMN price SET NOT NULL;

-- Days a staff member is away (holiday, sick day). No slots are offered on these days.
CREATE TABLE staff_time_off (
    id         BIGSERIAL PRIMARY KEY,
    staff_id   BIGINT       NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    off_date   DATE         NOT NULL,
    reason     VARCHAR(200),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (staff_id, off_date)
);
