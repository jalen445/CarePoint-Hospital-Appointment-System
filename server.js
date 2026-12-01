require('dotenv').config();
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hospital_appointments',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'development-only-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 2 }
}));
app.use(express.static(path.join(__dirname, 'public')));

const auth = (req,res,next) => req.session.user ? next() : res.status(401).json({error:'Please log in first.'});
const role = (...roles) => (req,res,next) => {
  if (!req.session.user || !roles.includes(req.session.user.role)) return res.status(403).json({error:'Not authorized.'});
  next();
};
const validDate = value => value && !Number.isNaN(new Date(value).getTime()) && new Date(value) > new Date();

app.get('/api/health', async (req,res) => {
  try { await pool.query('SELECT 1'); res.json({status:'ok',database:'connected'}); }
  catch { res.status(500).json({status:'error',database:'disconnected'}); }
});

app.post('/api/register', async (req,res) => {
  const {name,email,password} = req.body;
  if (!name || !email || !password || name.trim().length < 2 || password.length < 8 || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({error:'Enter a valid name/email and password (at least 8 characters).'});
  }
  try {
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)',
      [name.trim(),email.trim().toLowerCase(),hash,'patient']);
    req.session.user = {id:result.insertId,name:name.trim(),email:email.trim().toLowerCase(),role:'patient'};
    res.status(201).json({user:req.session.user});
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({error:'That email is already registered.'});
    res.status(500).json({error:'Could not create account.'});
  }
});

app.post('/api/login', async (req,res) => {
  const {email,password} = req.body;
  if (!email || !password) return res.status(400).json({error:'Email and password required.'});
  try {
    const [rows] = await pool.execute('SELECT id,name,email,password_hash,role FROM users WHERE email=? LIMIT 1',[email.trim().toLowerCase()]);
    const user = rows[0];
    const bcrypt = require('bcryptjs');
    if (!user || !(await bcrypt.compare(password,user.password_hash))) return res.status(401).json({error:'Incorrect email or password.'});
    req.session.user = {id:user.id,name:user.name,email:user.email,role:user.role};
    res.json({user:req.session.user});
  } catch { res.status(500).json({error:'Login failed.'}); }
});
app.post('/api/logout', (req,res) => req.session.destroy(() => res.json({message:'Logged out'})));
app.get('/api/me', (req,res) => res.json({user:req.session.user || null}));

app.get('/api/doctors', async (req,res) => {
  try {
    const [rows] = await pool.execute('SELECT id,name,specialty FROM doctors WHERE available=1 ORDER BY name');
    res.json(rows);
  } catch { res.status(500).json({error:'Could not load doctors.'}); }
});

// CREATE appointment
app.post('/api/appointments', auth, role('patient'), async (req,res) => {
  const {doctor_id,appointment_date,reason} = req.body;
  if (!doctor_id || !validDate(appointment_date) || !reason || reason.trim().length < 3 || reason.length > 500)
    return res.status(400).json({error:'Provide a doctor, future date/time, and reason (3-500 characters).'});
  try {
    const [doc] = await pool.execute('SELECT id FROM doctors WHERE id=? AND available=1',[doctor_id]);
    if (!doc.length) return res.status(400).json({error:'Doctor unavailable.'});
    // Prevent double-booking at the same time.
    const [conflict] = await pool.execute(
      "SELECT id FROM appointments WHERE doctor_id=? AND appointment_date=? AND status='scheduled' LIMIT 1",
      [doctor_id,appointment_date]);
    if (conflict.length) return res.status(409).json({error:'That time is already booked. Choose another time.'});
    const [result] = await pool.execute(
      'INSERT INTO appointments (patient_id,doctor_id,appointment_date,reason) VALUES (?,?,?,?)',
      [req.session.user.id,doctor_id,appointment_date,reason.trim()]);
    res.status(201).json({id:result.insertId,message:'Appointment booked.'});
  } catch { res.status(500).json({error:'Could not book appointment.'}); }
});

// READ appointments: patient sees only own; admin sees all. JOIN is used here.
app.get('/api/appointments', auth, async (req,res) => {
  const page = Math.max(1,parseInt(req.query.page || '1',10));
  const limit = Math.min(50,Math.max(1,parseInt(req.query.limit || '10',10)));
  const offset = (page-1)*limit;
  const isAdmin = req.session.user.role === 'admin';
  const where = isAdmin ? '' : 'WHERE a.patient_id=?';
  const params = isAdmin ? [] : [req.session.user.id];
  try {
    const [rows] = await pool.execute(
      `SELECT a.id,a.appointment_date,a.reason,a.status,
              p.name AS patient_name,p.email AS patient_email,
              d.name AS doctor_name,d.specialty
       FROM appointments a
       JOIN users p ON a.patient_id=p.id
       JOIN doctors d ON a.doctor_id=d.id
       ${where}
       ORDER BY a.appointment_date DESC LIMIT ? OFFSET ?`,
      [...params,limit,offset]);
    res.json({appointments:rows,page,limit});
  } catch { res.status(500).json({error:'Could not load appointments.'}); }
});

// UPDATE: patient may reschedule own future appointment; admin can update status.
app.put('/api/appointments/:id', auth, async (req,res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({error:'Invalid appointment ID.'});
  try {
    const [rows] = await pool.execute('SELECT * FROM appointments WHERE id=?',[id]);
    if (!rows.length) return res.status(404).json({error:'Appointment not found.'});
    const appt = rows[0];
    const isAdmin = req.session.user.role === 'admin';
    if (!isAdmin && appt.patient_id !== req.session.user.id) return res.status(403).json({error:'Not authorized.'});
    if (isAdmin && req.body.status) {
      if (!['scheduled','completed','cancelled'].includes(req.body.status)) return res.status(400).json({error:'Invalid status.'});
      await pool.execute('UPDATE appointments SET status=? WHERE id=?',[req.body.status,id]);
      return res.json({message:'Appointment status updated.'});
    }
    if (appt.status !== 'scheduled') return res.status(400).json({error:'Only scheduled appointments can be rescheduled.'});
    const {doctor_id,appointment_date,reason} = req.body;
    if (!doctor_id || !validDate(appointment_date) || !reason || reason.trim().length < 3) return res.status(400).json({error:'Valid doctor, future date/time, and reason required.'});
    const [conflict] = await pool.execute(
      "SELECT id FROM appointments WHERE doctor_id=? AND appointment_date=? AND status='scheduled' AND id<>? LIMIT 1",
      [doctor_id,appointment_date,id]);
    if (conflict.length) return res.status(409).json({error:'That time is already booked.'});
    await pool.execute('UPDATE appointments SET doctor_id=?,appointment_date=?,reason=? WHERE id=?',
      [doctor_id,appointment_date,reason.trim(),id]);
    res.json({message:'Appointment updated.'});
  } catch { res.status(500).json({error:'Could not update appointment.'}); }
});

// DELETE: patient can delete own; admin can delete any.
app.delete('/api/appointments/:id', auth, async (req,res) => {
  const id = Number(req.params.id);
  try {
    const [rows] = await pool.execute('SELECT patient_id FROM appointments WHERE id=?',[id]);
    if (!rows.length) return res.status(404).json({error:'Appointment not found.'});
    if (req.session.user.role !== 'admin' && rows[0].patient_id !== req.session.user.id) return res.status(403).json({error:'Not authorized.'});
    await pool.execute('DELETE FROM appointments WHERE id=?',[id]);
    res.json({message:'Appointment deleted.'});
  } catch { res.status(500).json({error:'Could not delete appointment.'}); }
});

// Admin-only doctor management (simple CREATE).
app.post('/api/doctors', auth, role('admin'), async (req,res) => {
  const {name,specialty} = req.body;
  if (!name || !specialty) return res.status(400).json({error:'Name and specialty required.'});
  try {
    const [r] = await pool.execute('INSERT INTO doctors (name,specialty) VALUES (?,?)',[name.trim(),specialty.trim()]);
    res.status(201).json({id:r.insertId});
  } catch { res.status(500).json({error:'Could not add doctor.'}); }
});

app.get('*', (req,res) => res.sendFile(path.join(__dirname,'public','index.html')));
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Hospital Appointment System running at http://localhost:${port}`));
