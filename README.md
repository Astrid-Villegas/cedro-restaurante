# Cedro — Cocina de Temporada 🌿

Sitio web full-stack para un restaurante ficticio de cocina mexicana contemporánea, con **sistema de reservaciones en tiempo real** y **panel administrativo** para gestionarlas. Proyecto de portafolio.

> Cedro es una marca ficticia creada con fines de práctica y demostración de habilidades full-stack (frontend + backend + base de datos).

## ✨ Características

- **Sitio público** de 5 páginas: Home, Menú, Reservaciones, Nosotros y Contacto.
- **Reservaciones online** con validación de fecha/hora, control de aforo por franja horaria y bloqueo atómico para evitar sobrecupo (transacciones SQL con `FOR UPDATE`).
- **Panel de administración** protegido con login (JWT) para ver, filtrar por fecha y cancelar reservaciones, con KPIs (total de reservas, personas esperadas, próxima reserva).
- **API REST** propia construida con Express y MySQL.
- Diseño responsive, sin frameworks de CSS (sistema de diseño propio con variables CSS).

## 🛠️ Tecnologías

**Frontend**
- HTML5, CSS3 (variables CSS, grid/flexbox), JavaScript vanilla

**Backend**
- Node.js + Express
- MySQL (`mysql2`)
- Autenticación con JWT (`jsonwebtoken`) y contraseñas hasheadas con `bcryptjs`
- `dotenv` para configuración por entorno

## 📁 Estructura del proyecto

```
cedro-restaurante/
├── index.html, menu.html, reservaciones.html, nosotros.html, contacto.html
├── css/style.css              # sistema de diseño (colores, tipografía, componentes)
├── js/
│   ├── config.js               # URL base de la API
│   ├── main.js                 # menú móvil, interacciones generales
│   └── reservaciones.js         # lógica del formulario de reservas
├── admin/
│   ├── login.html               # login del panel admin
│   └── dashboard.html           # panel de reservaciones (KPIs, tabla, filtros)
└── backend/
    ├── server.js                # API Express (rutas públicas + admin)
    ├── db.js                    # conexión MySQL y creación de tablas
    ├── seed-admin.js             # script para crear el usuario admin inicial
    ├── package.json
    └── .env.example              # plantilla de variables de entorno
```

## 🚀 Instalación y uso

### Requisitos
- Node.js 18+
- MySQL (por ejemplo, vía XAMPP)

### 1. Backend (API)

```bash
cd backend
npm install
cp .env.example .env   # y ajusta las variables si es necesario
npm run seed-admin      # crea el usuario administrador inicial
npm start                # o "npm run dev" para reinicio automático
```

La API queda disponible en `http://localhost:3001/api`.

### 2. Frontend

El frontend es estático: sirve la carpeta raíz con XAMPP/Apache o cualquier servidor HTTP y ábrelo en el navegador (por ejemplo, `http://localhost/cedro-restaurante/`). El archivo [js/config.js](js/config.js) define la URL de la API que consume el sitio.

### Variables de entorno (`backend/.env`)

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del servidor API (por defecto `3001`) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a MySQL |
| `JWT_SECRET` | Secreto para firmar los tokens de sesión del admin |
| `ADMIN_USER`, `ADMIN_PASSWORD` | Credenciales usadas por `seed-admin.js` para crear el primer usuario admin |
| `ALLOWED_ORIGIN` | Origen permitido por CORS |

## 📡 Endpoints principales

| Método | Ruta | Descripción | Auth |
|---|---|---|---|
| `GET` | `/api/health` | Estado de la API | No |
| `GET` | `/api/reservations/availability` | Disponibilidad de una fecha/hora | No |
| `POST` | `/api/reservations` | Crea una reservación | No |
| `POST` | `/api/admin/login` | Login del panel admin | No |
| `GET` | `/api/admin/reservations` | Lista reservaciones por fecha | Sí (JWT) |
| `DELETE` | `/api/admin/reservations/:id` | Cancela una reservación | Sí (JWT) |

## 🔒 Notas de seguridad

- Las contraseñas del admin se almacenan hasheadas (`bcryptjs`), nunca en texto plano.
- Las rutas del panel administrativo están protegidas con JWT.
- `backend/.env` no se incluye en el repositorio (ver `.gitignore`); usa `backend/.env.example` como plantilla.

## 📄 Licencia

Proyecto con fines educativos y de portafolio.
