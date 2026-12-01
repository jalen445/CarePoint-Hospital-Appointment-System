# 20-Minute Demo Script

## 1. Introduction (about 2 minutes)
“CarePoint is a hospital appointment management system. Patients can create an account, securely log in, view available doctors, book appointments, and manage their own appointments. It uses HTML, CSS, and JavaScript on the frontend, Express.js for the backend, and MySQL for persistence.”

## 2. Register and Login (3 minutes)
- Create a test account.
- Point out the registration endpoint in `server.js`.
- Explain that bcrypt hashes the password before storing it.
- Explain that the server creates a session after successful login.

## 3. Book (3 minutes)
- Click Book appointment.
- Choose a doctor, date/time, and reason.
- Submit.
- Explain the server validates the request and checks whether the selected doctor is already booked for that exact time.

## 4. Read + JOIN (3 minutes)
- Show the appointment dashboard.
- Open MySQL and run the JOIN query from README.
- Explain the appointment row references the patient and doctor; the JOIN retrieves their names and specialty.

## 5. Update (3 minutes)
- Explain `PUT /api/appointments/:id` supports rescheduling by the appointment owner.
- For a direct API demonstration, use a REST client and provide the appointment ID, new doctor ID/date, and reason.

## 6. Delete (2 minutes)
- Cancel an appointment in the UI.
- Explain DELETE checks ownership before deleting.

## 7. Security (2 minutes)
Show:
- bcrypt password hashing
- parameterized SQL (`pool.execute` with `?`)
- Helmet
- HttpOnly/SameSite session cookie
- ownership and role checks
- input validation

## 8. Scalability (2 minutes)
Show:
- MySQL connection pool (`connectionLimit: 10`)
- database indexes in `schema.sql`
- pagination query (`page`, `limit`, `LIMIT`, `OFFSET`)

## Closing
“CarePoint demonstrates full CRUD functionality, a relational database JOIN, multiple security controls, and scalability practices such as pooling, indexes, and pagination.”
