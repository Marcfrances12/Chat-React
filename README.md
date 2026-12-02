# 💬 Chat Interno

Chat corporativo en **tiempo real** para que los empleados de una empresa hablen entre ellos: canal general, chats privados, imágenes, emojis, respuestas a mensajes, confirmación de lectura y un panel de administración.

Hecho con **React + Vite** en el frontend y **Node.js + Express + Socket.io + MongoDB** en el backend.

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-4-010101?logo=socket.io&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47a248?logo=mongodb&logoColor=white)

---

## Índice

- [Funcionalidades](#funcionalidades)
- [Tecnologías](#tecnologías)
- [Requisitos](#requisitos)
- [Instalación](#instalación)
- [Puesta en marcha](#puesta-en-marcha)
- [Usarlo desde otros equipos de la red](#usarlo-desde-otros-equipos-de-la-red)
- [Roles y administración](#roles-y-administración)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Hooks de React utilizados](#hooks-de-react-utilizados)
- [API REST](#api-rest)
- [Eventos de Socket.io](#eventos-de-socketio)
- [Seguridad](#seguridad)
- [Problemas frecuentes](#problemas-frecuentes)

---

## Funcionalidades

**Cuentas y sesión**
- Registro e inicio de sesión con **JWT**; el token se guarda en `localStorage`.
- Contraseñas **cifradas con bcrypt** (nunca se guardan en texto).
- Cada usuario puede **cambiar su contraseña** desde la app (icono 🔑).
- Rutas protegidas con React Router: sin sesión no se puede entrar al chat.

**Mensajería**
- Canal **General** para toda la empresa y **chats privados** uno a uno.
- Mensajes en **tiempo real** con Socket.io.
- **Historial** guardado en MongoDB.
- Indicador de **"está escribiendo…"**.
- **Visto / no visto**: ✓ enviado, ✓✓ visto (con la hora), contador de no leídos por usuario y en el título de la pestaña.
- **Responder** a un mensaje concreto (botón ↩): aparece la cita y al pulsarla salta al mensaje original.
- **Imágenes** (JPG, PNG, GIF, WEBP, hasta 5 MB): botón 📎, pegar con `Ctrl+V` o arrastrar. Se amplían al hacer clic.
- **Emojis** con selector por categorías y "recientes". Los mensajes de solo emojis se ven en grande.

**Usuarios**
- Lista de compañeros con estado **en línea** y **última conexión**.
- La lista se actualiza **sola**: cuando alguien se registra o se conecta aparece sin recargar.
- Buscador de usuarios.

**Panel de administración** (`/admin`)
- Estadísticas: usuarios, conectados, mensajes, últimas 24 h, no leídos y usuarios más activos.
- Activar / desactivar y eliminar usuarios (al desactivar, se le expulsa al momento).
- Cambiar roles y moderar (eliminar) mensajes.
- Se actualiza en tiempo real.

---

## Tecnologías

| Parte | Tecnologías |
| --- | --- |
| Frontend | React 19, Vite, React Router, Context API, Socket.io client, `fetch` |
| Backend | Node.js, Express 5, Socket.io, Mongoose, JSON Web Token, bcryptjs, Multer |
| Base de datos | MongoDB |

---

## Requisitos

- [Node.js](https://nodejs.org/) **18 o superior**
- [MongoDB](https://www.mongodb.com/try/download/community) en marcha (por defecto en `mongodb://127.0.0.1:27017`), o una base de datos en MongoDB Atlas.

---

## Instalación

```bash
git clone https://github.com/TU_USUARIO/chat-interno.git
cd chat-interno

# Dependencias del servidor y del cliente
npm --prefix server install
npm --prefix client install
```

Crea el archivo de configuración del servidor a partir del ejemplo:

```bash
cp server/.env.example server/.env
```

Y edita `server/.env`:

| Variable | Descripción | Ejemplo |
| --- | --- | --- |
| `PORT` | Puerto del servidor | `4000` |
| `MONGODB_URI` | Conexión a MongoDB | `mongodb://127.0.0.1:27017/xat_intern` |
| `JWT_SECRET` | Clave para firmar las sesiones. **Pon una larga y aleatoria** | ver abajo |
| `CLIENT_ORIGIN` | Origen permitido por CORS (modo desarrollo) | `http://localhost:5173` |

Para generar un `JWT_SECRET` seguro:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> ⚠️ El archivo `.env` **no se sube a GitHub** (está en `.gitignore`). No compartas nunca su contenido.

---

## Puesta en marcha

### Modo normal (un solo puerto)

Compila el cliente y arranca el servidor, que sirve la app, la API y Socket.io en el mismo puerto:

```bash
npm run servidor
```

Abre **http://localhost:4000**.

### Modo desarrollo (recarga automática)

En dos terminales:

```bash
npm --prefix server run dev     # backend en http://localhost:4000
npm --prefix client run dev     # frontend en http://localhost:5173
```

Abre **http://localhost:5173**. Vite redirige `/api`, `/socket.io` y `/uploads` al backend.

### Scripts disponibles

| Comando (desde la raíz) | Qué hace |
| --- | --- |
| `npm run servidor` | Compila el cliente y arranca el servidor |
| `npm run build` | Solo compila el cliente (`client/dist`) |
| `npm start` | Solo arranca el servidor |
| `npm --prefix server run dev` | Servidor con recarga automática |
| `npm --prefix client run dev` | Cliente con Vite |
| `npm --prefix server run usuario -- …` | Herramienta de administración por consola (ver abajo) |

---

## Usarlo desde otros equipos de la red

El servidor escucha en todas las interfaces, así que otros ordenadores o móviles de la **misma red** pueden entrar con la IP del equipo que lo ejecuta:

```
http://<IP-del-servidor>:4000
```

Al arrancar, el servidor muestra en la consola las direcciones disponibles (`En la red local: http://…`).

Si desde otro equipo no carga, abre el puerto en el firewall de Windows (PowerShell **como administrador**):

```powershell
New-NetFirewallRule -DisplayName "Chat Interno 4000" -Direction Inbound -Protocol TCP -LocalPort 4000 -Action Allow
```

---

## Roles y administración

| | superadmin | admin | usuario |
| --- | :---: | :---: | :---: |
| Usar el chat | ✅ | ✅ | ✅ |
| Entrar al panel de administración | ✅ | ✅ | ❌ |
| Desactivar / eliminar usuarios normales | ✅ | ✅ | ❌ |
| Gestionar a otros administradores | ✅ | ❌ | ❌ |
| Dar o quitar el rol de admin | ✅ | ❌ | ❌ |
| Modificar al superadmin | nadie | ❌ | ❌ |

- El **primer usuario que se registra** es administrador automáticamente.
- El rol de **superadmin** solo se asigna desde la consola del servidor:

```bash
# Convertir a alguien en superadmin
npm --prefix server run usuario -- "NombreDeUsuario" --superadmin

# Cambiar la contraseña de un usuario (la pide oculta y la guarda cifrada)
npm --prefix server run usuario -- "NombreDeUsuario" --password

# Cambiar el rol
npm --prefix server run usuario -- "NombreDeUsuario" --admin
npm --prefix server run usuario -- "NombreDeUsuario" --user
```

La contraseña nunca se escribe como argumento del comando, para que no quede en el historial de la terminal.

---

## Estructura del proyecto

```
chat-interno/
├── package.json              Scripts de la raíz (build, start, servidor)
├── server/
│   ├── .env.example          Plantilla de configuración
│   ├── scripts/usuario.js    Herramienta de consola (roles y contraseñas)
│   ├── uploads/              Imágenes subidas (no se sube a GitHub)
│   └── src/
│       ├── index.js          Express + Socket.io + MongoDB; sirve client/dist
│       ├── socket.js         Tiempo real: mensajes, vistos, escribiendo, en línea
│       ├── uploads.js        Subida y validación de imágenes (Multer)
│       ├── middleware/auth.js  JWT, requireAuth, requireAdmin
│       ├── models/           User, Message
│       └── routes/           auth, users, messages, admin
└── client/
    ├── vite.config.js        Proxy a la API en desarrollo
    └── src/
        ├── api.js            Cliente HTTP con fetch + token de localStorage
        ├── context/
        │   ├── AuthContext.jsx    Sesión global (Context + useReducer)
        │   └── SocketContext.jsx  Conexión Socket.io compartida
        ├── components/
        │   ├── Login.jsx, Register.jsx
        │   ├── Xat.jsx            Pantalla principal del chat
        │   ├── Users.jsx          Lista de usuarios
        │   ├── MessageList.jsx    Mensajes, citas, imágenes, vistos
        │   ├── MessageInput.jsx   Escribir, emojis, imágenes, responder
        │   ├── EmojiPicker.jsx
        │   ├── Navbar.jsx, ProtectedRoute.jsx
        └── pages/
            ├── AdminDashboard.jsx Panel de administración
            └── ChangePassword.jsx Cambiar contraseña
```

---

## Hooks de React utilizados

| Hook | Dónde y para qué |
| --- | --- |
| `useState` | Formularios, texto e imagen del mensaje, buscador de usuarios, panel de administración |
| `useEffect` | Validar el token al cargar, cargar el historial, suscribirse a eventos del socket, scroll automático |
| `useContext` | `useAuth()` (sesión) y `useSocket()` (conexión en tiempo real) |
| `useRef` | Instancia del socket, conversación activa dentro de los eventos, scroll al final, foco y posición del cursor, temporizadores de "escribiendo" |
| `useReducer` | Estado de la sesión (`AuthContext`) y estado completo del chat (`Xat`) |

---

## API REST

Todas las rutas (salvo registro e inicio de sesión) requieren la cabecera `Authorization: Bearer <token>`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| POST | `/api/auth/register` | Registro |
| POST | `/api/auth/login` | Inicio de sesión |
| GET | `/api/auth/me` | Usuario actual |
| PATCH | `/api/auth/password` | Cambiar la propia contraseña |
| GET | `/api/users` | Usuarios, estado en línea y no leídos |
| GET | `/api/messages/general` | Historial del canal general |
| GET | `/api/messages/private/:userId` | Historial privado con un usuario |
| PATCH | `/api/messages/private/:userId/read` | Marcar como vistos |
| POST | `/api/uploads` | Subir una imagen (`multipart/form-data`, campo `image`) |
| GET | `/api/admin/stats` | Estadísticas *(admin)* |
| GET | `/api/admin/users` | Todos los usuarios *(admin)* |
| PATCH | `/api/admin/users/:id` | Activar/desactivar o cambiar rol *(admin)* |
| DELETE | `/api/admin/users/:id` | Eliminar usuario y sus mensajes *(admin)* |
| GET | `/api/admin/messages` | Últimos mensajes *(admin)* |
| DELETE | `/api/admin/messages/:id` | Eliminar mensaje *(admin)* |

---

## Eventos de Socket.io

El socket se autentica con el mismo JWT (`io(url, { auth: { token } })`).

| Evento | Dirección | Datos |
| --- | --- | --- |
| `message:send` | cliente → servidor | `{ to, content, image, replyTo }` (con confirmación) |
| `message:new` | servidor → cliente | Mensaje nuevo |
| `messages:read` | ambos | Marcar / avisar de mensajes vistos |
| `typing` | ambos | `{ to, typing }` |
| `user:online` / `user:offline` | servidor → cliente | Alguien se conecta o desconecta |
| `users:online` | servidor → cliente | Lista de conectados al entrar |
| `users:changed` | servidor → cliente | La lista de usuarios ha cambiado (registro, roles…) |
| `message:deleted` | servidor → cliente | Un admin ha borrado un mensaje |

---

## Seguridad

- Contraseñas cifradas con **bcrypt**.
- Sesiones con **JWT** que caducan a los 7 días; el servidor comprueba en cada petición que el usuario sigue existiendo y está activo.
- Las imágenes se validan por tipo y tamaño, se guardan con **nombre aleatorio** y se sirven con `X-Content-Type-Options: nosniff`. No se aceptan SVG.
- El servidor comprueba que solo se puede responder a mensajes de la misma conversación y que las imágenes enviadas existen.
- Permisos de administración comprobados en el servidor, no solo en la interfaz.

> Las imágenes no requieren sesión para verse: cualquiera con el enlace exacto puede abrirlas (los nombres son aleatorios y no se pueden adivinar). Pensado para una red interna de confianza.

---

## Problemas frecuentes

| Problema | Solución |
| --- | --- |
| `Error conectando a MongoDB` | Comprueba que MongoDB está en marcha y que `MONGODB_URI` es correcta |
| `Falta JWT_SECRET` | Crea `server/.env` a partir de `server/.env.example` |
| Otros equipos no pueden entrar | Misma red, puerto 4000 abierto en el firewall y usar la IP, no `localhost` |
| La página carga pero no llegan mensajes | Recarga; si sigue, revisa que el servidor no se haya parado |
| `EADDRINUSE` al arrancar | El puerto 4000 ya está en uso: cierra el otro servidor o cambia `PORT` |
