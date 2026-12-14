# BookEase

Online appointment booking for small businesses such as salons, clinics and tuition classes. Customers pick a service, a staff member and a free time slot. The owner manages services, staff working hours and the daily schedule.

**Live demo:** _add your link here_ · **Demo admin:** _add credentials here_

![Home page](docs/screenshots/home.png)

## Features

**Customers**
- Sign up and log in (JWT)
- Browse services with prices and durations
- See real free time slots for a chosen staff member and day
- Book, view upcoming and past bookings, and cancel

**Admin (business owner)**
- Overview dashboard: today's appointments, 30-day takings, no-show rate, bookings per day chart, takings by service, stylist workload
- Bookings manager: search, filter by date, stylist and status, paginate; create, edit/reschedule, complete, no-show, cancel or delete
- Book phone calls and walk-ins, including adding a new customer on the spot
- Customers: search and sort, add, edit, delete (only without history), full visit history and total spent
- Staff: add, edit, pause, delete (only without bookings), weekly hours and days off (time off)
- Services: add, edit, hide, delete (only if never booked)
- Real photos: hero, salon interior and stylist portraits
- Day timeline with one column per stylist, plus appointment count, completion and expected takings
- Mark appointments as done or no-show, or cancel them
- Add, edit and hide services
- Add staff and set each person's weekly working hours

**Engineering**
- Double booking is impossible, even under concurrent requests (see below)
- Role-based access control enforced on the API
- Consistent JSON error format and field-level validation messages
- Database schema managed with Flyway migrations
- Unit tests for slot logic, plus integration tests against real PostgreSQL (Testcontainers)
- Docker Compose for local setup, GitHub Actions CI

![Booking flow](docs/screenshots/booking.png)

| Admin schedule | Staff hours |
| --- | --- |
| ![Schedule](docs/screenshots/admin-schedule.png) | ![Staff](docs/screenshots/admin-staff.png) |

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS v4, Lucide icons |
| Backend | Java 21, Spring Boot 3, Spring Security, Spring Data JPA |
| Database | PostgreSQL 16, Flyway |
| Auth | JWT (jjwt), BCrypt password hashing |
| Testing | JUnit 5, AssertJ, MockMvc, Testcontainers |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Architecture

```
Browser ──► Next.js frontend ──(REST + JWT)──► Spring Boot API ──► PostgreSQL
```

```
backend/src/main/java/com/bookease/backend
├── auth/       register, login, current user
├── booking/    availability, bookings, SlotCalculator
├── offering/   services the business sells
├── staff/      staff and weekly working hours
├── security/   JWT filter and Spring Security config
├── user/       user entity and repository
├── common/     error handling
└── config/     app settings, admin seeding, health check
```

## Running it locally

**You need:** Java 21, Maven, Node.js 20+, Docker.

```bash
# 1. Start PostgreSQL
docker compose up -d db

# 2. Start the API (http://localhost:8080)
cd backend
mvn spring-boot:run

# 3. In another terminal, start the website (http://localhost:3000)
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

On first start the API creates an admin account: `admin@bookease.local` / `admin12345`. Change these with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables. Demo services and staff are added by `V2__seed_demo_data.sql`.

To run everything in Docker instead: `cp .env.example .env`, edit it, then `docker compose --profile full up --build`.

### Demo mode (no backend)

Set `NEXT_PUBLIC_DEMO=true` in `frontend/.env.local` and the website runs on built-in sample data in the browser (`src/lib/demoApi.ts`). This is handy for a portfolio link on Vercel when the API isn't hosted. The login page then offers one-click "customer" and "salon owner" logins.

### Photos

The website's photos live in `frontend/public/images`:

| File | Where it shows |
| --- | --- |
| `hero.jpg` | Top of the home page |
| `salon.jpg` | "Where beauty meets expertise" section and inner page headers |
| `styling.jpg` | Login page and the "Book your appointment" band |
| `stylist-nadeesha.jpg`, `stylist-kasun.jpg`, `stylist-hiruni.jpg` | Stylist portraits (matched on first name in `src/lib/photos.ts`) |

To use other photos, replace these files and keep the names. For a new stylist, add a line to `src/lib/photos.ts`; anyone without a photo is shown with their initials. Next.js resizes and compresses the photos automatically.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | local Docker database | PostgreSQL connection |
| `JWT_SECRET` | dev-only value | Signing key, at least 32 characters. **Always set in production.** |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | see above | First admin account |
| `APP_TIMEZONE` | `Asia/Colombo` | Business time zone for working hours |
| `SLOT_INTERVAL_MINUTES` | `30` | How often a slot can start |
| `CORS_ORIGINS` | `http://localhost:3000` | Frontend URL(s), comma-separated |

## Tests

```bash
cd backend && mvn verify     # integration tests run automatically when Docker is running
cd frontend && npm run lint && npm run build
```

## API

| Method | Path | Access |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Public |
| GET | `/api/auth/me` | Logged in |
| GET | `/api/services`, `/api/staff`, `/api/staff/{id}/hours` | Public |
| GET | `/api/availability?serviceId=&staffId=&date=` | Public |
| POST | `/api/bookings` | Logged in |
| GET | `/api/bookings/me` | Logged in |
| POST | `/api/bookings/{id}/cancel` | Owner or admin |
| POST / PUT / DELETE | `/api/services/**`, `/api/staff/**` | Admin |
| PUT | `/api/staff/{id}/hours` | Admin |
| GET | `/api/admin/bookings?from=&to=` | Admin |
| PATCH | `/api/admin/bookings/{id}/status` | Admin |
| POST / PUT / DELETE | `/api/admin/bookings`, `/api/admin/bookings/{id}` | Admin |
| GET / POST / PUT / DELETE | `/api/admin/customers`, `/api/admin/customers/{id}` | Admin |
| DELETE | `/api/admin/services/{id}`, `/api/admin/staff/{id}` | Admin |
| GET / POST / DELETE | `/api/admin/staff/{id}/time-off` | Admin |

## Design decisions

**Preventing double booking.** There are two layers. First, the API only accepts a start time that is in the current list of free slots, which gives a friendly error. Second, if two customers submit the same slot at the same moment, both can pass that check. To stop that, the `bookings` table has a PostgreSQL exclusion constraint:

```sql
EXCLUDE USING gist (staff_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&)
WHERE (status <> 'CANCELLED')
```

The database rejects any two active bookings for the same staff member whose time ranges overlap. The API turns that error into a `409 Conflict`, and the frontend refreshes the slots. `BookingFlowIntegrationTest` proves this by inserting an overlapping booking directly.

**Time zones.** Booking times are stored as `TIMESTAMPTZ` (UTC instants). Working hours are stored as local times in the business time zone, because "9:00 to 17:00" means local time. The frontend formats every time in the business time zone, so a customer abroad still sees salon time.

**Pure slot logic.** `SlotCalculator` has no Spring or database code, so its edge cases (back-to-back bookings, long services, past times) are covered by fast unit tests. Time comes from an injected `Clock` so it can be fixed in tests.

**Safe deletes.** Records with history can't be deleted (a service that was booked, a stylist or customer with bookings). The API answers 409 with a hint to hide, pause or edit instead, so reports never lose data.

**Price snapshot.** Each booking stores the price at the time it was made, so changing a service price never rewrites past takings.

**Motion with care.** One orchestrated hero entrance, gentle reveals on scroll, and animations that answer actions (dialogs, toasts, charts). All motion is turned off when the device asks for reduced motion.

**Soft deletes.** Old bookings still reference services and staff, so those records are hidden (`active = false`) instead of being deleted.

**Stateless auth.** The API issues a JWT containing the user id and role. A filter verifies it on each request, without a database lookup. Admin routes are protected by role in `SecurityConfig`. Frontend route guards are only for user experience.

## Deployment

1. **Database:** create a free PostgreSQL database on [Neon](https://neon.tech). The `btree_gist` extension is supported there.
2. **API:** deploy `backend/` to [Render](https://render.com) as a Docker web service. Set `DB_URL` (in `jdbc:postgresql://...` form), `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CORS_ORIGINS` (your Vercel URL).
3. **Website:** import the repo into [Vercel] with root directory `frontend`, and set `NEXT_PUBLIC_API_URL` to the Render URL.

[Vercel]: https://vercel.com

## Roadmap

- [ ] Email confirmation and reminder the day before
- [ ] Online payment or deposit (Stripe test mode or PayHere sandbox)
- [ ] "Any available staff" option
- [ ] Limit which staff members offer which services
- [ ] Store the token in an httpOnly cookie instead of localStorage
- [ ] Weekly calendar view for the admin
