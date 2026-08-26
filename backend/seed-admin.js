require('dotenv').config();
const bcrypt = require('bcryptjs');
const { bootstrap } = require('./db');

async function seed() {
  const pool = await bootstrap();
  const usuario = process.env.ADMIN_USER || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'cedro2026';
  const hash = await bcrypt.hash(password, 10);

  await pool.query(
    `INSERT INTO admin_users (usuario, password_hash) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
    [usuario, hash]
  );

  console.log(`Usuario admin listo: "${usuario}" / contraseña definida en ADMIN_PASSWORD (.env)`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Error al crear el usuario admin:', err.message);
  process.exit(1);
});
