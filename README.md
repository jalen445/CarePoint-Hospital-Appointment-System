# CarePoint — Hospital Appointment Management System
CSCI 5436 Final Term Project

## Stack
- Frontend: HTML, CSS, browser JavaScript
- Server: Node.js + Express
- Database: MySQL
- Security: bcrypt password hashing, parameterized SQL, Helmet, session cookies, server-side authorization, input validation
- Scalability: MySQL connection pool, indexes, paginated appointment query, modular API endpoints

## Setup (Mac)
1. Install Node.js LTS and MySQL.
2. Open Terminal and navigate to this project folder.
3. Run:
   ```bash
   npm install
   ```
4. Create the database and tables:
   ```bash
   mysql -u root -p < database/schema.sql
   ```
5. Copy `.env.example` to `.env` and edit the MySQL credentials:
   ```bash
   cp .env.example .env
   ```
6. Start:
   ```bash
   npm start
   ```
7. Open http://localhost:3000

## Demo
Register a patient account using the webpage. Then book an appointment with one of the seeded doctors, view it in the dashboard, and cancel it.

## CRUD coverage
- Create: patient registration and appointment booking; admin can add doctors.
- Read: appointments list and doctor dropdown.
- Update: appointment rescheduling (PUT API); admin can change appointment status.
- Delete: appointment deletion/cancellation (DELETE API).

## JOIN
The appointments listing joins `appointments`, `users`, and `doctors` to show patient and doctor details.

## Security features (at least two)
1. Passwords are hashed with bcryptjs (12 salt rounds), never stored in plaintext.
2. SQL injection prevention: all data queries use `?` placeholders and `pool.execute`.
3. Helmet sets security headers.
4. Session cookie is HttpOnly and SameSite Strict.
5. Authentication and role authorization middleware.
6. Input validation and request size limit.

## Scalability features (at least two)
1. MySQL connection pooling with a max of 10 connections.
2. Indexes on frequently queried columns and appointment date combinations.
3. Appointment listing supports page and limit parameters.
4. Separate endpoints/middleware for maintainable modularity.

## API endpoints
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/register` | Create patient account |
| POST | `/api/login` | Login |
| POST | `/api/logout` | Logout |
| GET | `/api/me` | Current session |
| GET | `/api/doctors` | Available doctors |
| POST | `/api/appointments` | Create appointment |
| GET | `/api/appointments?page=1&limit=10` | Read appointments (JOIN) |
| PUT | `/api/appointments/:id` | Update/reschedule or admin status |
| DELETE | `/api/appointments/:id` | Delete appointment |
| POST | `/api/doctors` | Admin adds doctor |

## Important demo note
The seeded doctors are stored in the `doctors` table. A demo patient account can be registered through the app. To demonstrate the admin-only endpoint, create an admin user manually or change an existing user's role in MySQL:
```sql
UPDATE users SET role='admin' WHERE email='your_email@example.com';
```
Log out and log back in after changing the role.

## SQL JOIN demonstration
Run in MySQL:
```sql
SELECT a.id, p.name AS patient, d.name AS doctor, d.specialty,
       a.appointment_date, a.status
FROM appointments a
JOIN users p ON a.patient_id=p.id
JOIN doctors d ON a.doctor_id=d.id;
```

## Suggested 20-minute presentation
- 0–2 min: project overview and problem statement
- 2–5 min: register/login and explain password hashing/session
- 5–9 min: book appointment and show validation
- 9–12 min: dashboard/read operation and JOIN result
- 12–15 min: update/reschedule and delete/cancel
- 15–17 min: show security fixes in code
- 17–19 min: show scalability (pool, indexes, pagination)
- 19–20 min: questions

This is a class demo starter, not production medical software. Do not store real patient data.
