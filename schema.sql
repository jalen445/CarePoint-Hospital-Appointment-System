CREATE DATABASE IF NOT EXISTS hospital_appointments;
USE hospital_appointments;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('patient','doctor','admin') NOT NULL DEFAULT 'patient',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_email (email)
);

CREATE TABLE IF NOT EXISTS doctors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  specialty VARCHAR(100) NOT NULL,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_doctors_available (available),
  INDEX idx_doctors_specialty (specialty)
);

CREATE TABLE IF NOT EXISTS appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  appointment_date DATETIME NOT NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('scheduled','completed','cancelled') NOT NULL DEFAULT 'scheduled',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id),
  INDEX idx_appointments_patient_date (patient_id, appointment_date),
  INDEX idx_appointments_doctor_date (doctor_id, appointment_date),
  INDEX idx_appointments_status_date (status, appointment_date)
);

-- Demo doctors (no login account required for doctor dropdown)
INSERT INTO doctors (name, specialty) VALUES
('Dr. Maya Patel','Family Medicine'),
('Dr. Marcus Reed','Cardiology'),
('Dr. Elena Brooks','Dermatology'),
('Dr. Daniel Kim','Pediatrics')
ON DUPLICATE KEY UPDATE name=VALUES(name);
