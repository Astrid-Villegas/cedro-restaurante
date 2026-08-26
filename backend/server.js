require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { bootstrap } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-cambia-esto';
const SLOT_CAPACIDAD = 6; // mesas disponibles por franja de 30 min
const HORARIO = { inicio: '13:00', fin: '22:00' }; // última hora para reservar
const DIA_CERRADO = 1; // 0=domingo ... 1=lunes cerrado

function horaValida(hora) {
  return /^\d{2}:\d{2}$/.test(hora) && hora >= HORARIO.inicio && hora <= HORARIO.fin;
}

function fechaValida(fecha) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const d = new Date(fecha + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return false;
  if (d < hoy) return false;
  if (d.getDay() === DIA_CERRADO) return false;
  return true;
}

async function main() {
  const pool = await bootstrap();
  const app = express();

  app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));
  app.use(express.json());

  function requireAdmin(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'No autorizado' });
    try {
      req.admin = jwt.verify(token, JWT_SECRET);
      next();
    } catch {
      return res.status(401).json({ error: 'Sesión inválida o expirada' });
    }
  }

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  // Disponibilidad de un horario específico
  app.get('/api/reservations/availability', async (req, res) => {
    const { fecha, hora } = req.query;
    if (!fechaValida(fecha) || !horaValida(hora)) {
      return res.status(400).json({ error: 'Fecha u hora inválida' });
    }
    const [rows] = await pool.query(
      'SELECT capacidad, reservado FROM reservation_slots WHERE fecha = ? AND hora = ?',
      [fecha, hora]
    );
    const capacidad = rows[0]?.capacidad ?? SLOT_CAPACIDAD;
    const reservado = rows[0]?.reservado ?? 0;
    res.json({ disponible: reservado < capacidad, restantes: Math.max(capacidad - reservado, 0) });
  });

  // Crear reservación — bloquea el horario de forma atómica para evitar duplicados
  app.post('/api/reservations', async (req, res) => {
    const { nombre, telefono, fecha, hora, personas, notas } = req.body || {};

    if (!nombre || String(nombre).trim().length < 2) {
      return res.status(400).json({ error: 'Nombre inválido' });
    }
    if (!telefono || !/^[0-9+()\-\s]{7,20}$/.test(telefono)) {
      return res.status(400).json({ error: 'Teléfono inválido' });
    }
    if (!fechaValida(fecha)) {
      return res.status(400).json({ error: 'Fecha inválida: elige un día futuro y recuerda que cerramos los lunes' });
    }
    if (!horaValida(hora)) {
      return res.status(400).json({ error: `Hora inválida: reservamos de ${HORARIO.inicio} a ${HORARIO.fin}` });
    }
    const numPersonas = parseInt(personas, 10);
    if (!numPersonas || numPersonas < 1 || numPersonas > 12) {
      return res.status(400).json({ error: 'Número de personas inválido (1 a 12)' });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        'INSERT IGNORE INTO reservation_slots (fecha, hora, capacidad, reservado) VALUES (?, ?, ?, 0)',
        [fecha, hora, SLOT_CAPACIDAD]
      );

      const [slotRows] = await conn.query(
        'SELECT capacidad, reservado FROM reservation_slots WHERE fecha = ? AND hora = ? FOR UPDATE',
        [fecha, hora]
      );
      const slot = slotRows[0];

      if (slot.reservado >= slot.capacidad) {
        await conn.rollback();
        return res.status(409).json({ error: 'Ese horario ya no tiene disponibilidad. Elige otra hora.' });
      }

      await conn.query(
        'UPDATE reservation_slots SET reservado = reservado + 1 WHERE fecha = ? AND hora = ?',
        [fecha, hora]
      );

      const [result] = await conn.query(
        'INSERT INTO reservations (nombre, telefono, fecha, hora, personas, notas) VALUES (?, ?, ?, ?, ?, ?)',
        [nombre.trim(), telefono.trim(), fecha, hora, numPersonas, (notas || '').trim() || null]
      );

      await conn.commit();
      res.status(201).json({ id: result.insertId, nombre, fecha, hora, personas: numPersonas });
    } catch (err) {
      await conn.rollback();
      console.error(err);
      res.status(500).json({ error: 'No se pudo procesar la reservación' });
    } finally {
      conn.release();
    }
  });

  // Login admin
  app.post('/api/admin/login', async (req, res) => {
    const { usuario, password } = req.body || {};
    if (!usuario || !password) return res.status(400).json({ error: 'Faltan credenciales' });

    const [rows] = await pool.query('SELECT * FROM admin_users WHERE usuario = ?', [usuario]);
    const admin = rows[0];
    if (!admin) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });

    const ok = await bcrypt.compare(password, admin.password_hash);
    if (!ok) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });

    const token = jwt.sign({ usuario: admin.usuario, id: admin.id }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, usuario: admin.usuario });
  });

  // Reservaciones del día (panel admin)
  app.get('/api/admin/reservations', requireAdmin, async (req, res) => {
    const fecha = req.query.fecha || new Date().toISOString().slice(0, 10);
    const [rows] = await pool.query(
      'SELECT id, nombre, telefono, fecha, hora, personas, notas, created_at FROM reservations WHERE fecha = ? ORDER BY hora ASC',
      [fecha]
    );
    res.json({ fecha, reservaciones: rows });
  });

  // Cancelar una reservación (libera el lugar en el horario)
  app.delete('/api/admin/reservations/:id', requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query('SELECT fecha, hora FROM reservations WHERE id = ? FOR UPDATE', [req.params.id]);
      if (!rows[0]) {
        await conn.rollback();
        return res.status(404).json({ error: 'Reservación no encontrada' });
      }
      const { fecha, hora } = rows[0];
      await conn.query('DELETE FROM reservations WHERE id = ?', [req.params.id]);
      await conn.query(
        'UPDATE reservation_slots SET reservado = GREATEST(reservado - 1, 0) WHERE fecha = ? AND hora = ?',
        [fecha, hora]
      );
      await conn.commit();
      res.json({ ok: true });
    } catch (err) {
      await conn.rollback();
      console.error(err);
      res.status(500).json({ error: 'No se pudo cancelar la reservación' });
    } finally {
      conn.release();
    }
  });

  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => console.log(`Cedro API escuchando en http://localhost:${PORT}`));
}

main().catch((err) => {
  console.error('No se pudo iniciar el servidor:', err);
  process.exit(1);
});
