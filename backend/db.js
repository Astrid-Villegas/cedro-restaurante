require('dotenv').config();
const mysql = require('mysql2/promise');

const DB_NAME = process.env.DB_NAME || 'cedro_restaurante';

async function bootstrap() {
  const root = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  });

  await root.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4`);
  await root.end();

  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS reservation_slots (
      id INT AUTO_INCREMENT PRIMARY KEY,
      fecha DATE NOT NULL,
      hora TIME NOT NULL,
      capacidad INT NOT NULL DEFAULT 6,
      reservado INT NOT NULL DEFAULT 0,
      UNIQUE KEY uniq_fecha_hora (fecha, hora)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS reservations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(120) NOT NULL,
      telefono VARCHAR(30) NOT NULL,
      fecha DATE NOT NULL,
      hora TIME NOT NULL,
      personas INT NOT NULL,
      notas VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      usuario VARCHAR(60) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL
    )
  `);

  return pool;
}

module.exports = { bootstrap, DB_NAME };
