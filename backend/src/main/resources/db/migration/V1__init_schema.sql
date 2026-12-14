-- btree_gist lets us combine "=" on staff_id with "&&" (overlaps) on a time range
-- in a single exclusion constraint. This is what makes double booking impossible
-- at the database level, even if two requests arrive at the same millisecond.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
    id            BIGSERIAL PRIMARY KEY,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(120) NOT NULL,
    phone         VARCHAR(30),
    role          VARCHAR(20)  NOT NULL CHECK (role IN ('CUSTOMER', 'ADMIN')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE services (
    id               BIGSERIAL PRIMARY KEY,
    name             VARCHAR(120)  NOT NULL,
    description      TEXT,
    duration_minutes INT           NOT NULL CHECK (duration_minutes BETWEEN 5 AND 480),
    price            NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    active           BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE staff (
    id         BIGSERIAL PRIMARY KEY,
    name       VARCHAR(120) NOT NULL,
    title      VARCHAR(120),
    active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- One row per staff member per weekday they work. day_of_week: 1 = Monday ... 7 = Sunday (ISO).
CREATE TABLE working_hours (
    id          BIGSERIAL PRIMARY KEY,
    staff_id    BIGINT   NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    day_of_week INT      NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time  TIME     NOT NULL,
    end_time    TIME     NOT NULL,
    CHECK (end_time > start_time),
    UNIQUE (staff_id, day_of_week)
);

CREATE TABLE bookings (
    id          BIGSERIAL PRIMARY KEY,
    customer_id BIGINT      NOT NULL REFERENCES users(id),
    service_id  BIGINT      NOT NULL REFERENCES services(id),
    staff_id    BIGINT      NOT NULL REFERENCES staff(id),
    start_time  TIMESTAMPTZ NOT NULL,
    end_time    TIMESTAMPTZ NOT NULL,
    status      VARCHAR(20) NOT NULL CHECK (status IN ('CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW')),
    notes       VARCHAR(500),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (end_time > start_time),
    CONSTRAINT no_overlapping_bookings EXCLUDE USING gist (
        staff_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    ) WHERE (status <> 'CANCELLED')
);

CREATE INDEX idx_bookings_customer ON bookings(customer_id);
CREATE INDEX idx_bookings_start ON bookings(start_time);
