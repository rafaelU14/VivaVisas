# VivaVisas

Sistema de gestión de citas y asesorías migratorias. Permite agendar, reprogramar y cancelar citas por asesor, evita cruces de horario y refleja cada cambio en Google Calendar.

## Funcionalidades

- Inicio de sesión con JWT y roles de administrador y asesor.
- Gestión de usuarios y clientes.
- Agenda de citas con consulta de disponibilidad.
- Reprogramación y cancelación con motivo y registro de auditoría.
- Sincronización con Google Calendar.

## Tecnologías

| Capa | Herramientas |
|---|---|
| Frontend | React, Vite, FullCalendar, TanStack Query |
| Backend | Node.js, Express, TypeORM, Zod |
| Base de datos | PostgreSQL (Neon) |
| Pruebas | Vitest |
| Integraciones | Google Calendar API |

## Arquitectura

El backend sigue una arquitectura hexagonal (puertos y adaptadores).

```text
backend/src/
├── domain/          Reglas de negocio, estados y errores
├── application/     Casos de uso y puertos
├── infrastructure/  HTTP, base de datos y servicios externos
└── config/          Composición de dependencias
```

Las dependencias apuntan hacia adentro: `domain` no conoce a las demás capas y los casos de uso reciben sus adaptadores desde `config/dependencies.js`.

## Puesta en marcha

### Requisitos

- Node.js 22.12 o superior
- Una base de datos PostgreSQL

### 1. Instalar dependencias

```bash
npm install
npm run install:all
```

### 2. Configurar el entorno

Copia `backend/.env.example` como `backend/.env` y completa los valores. El archivo `.env` no debe subirse al repositorio.

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL |
| `JWT_SECRET` | Firma de los tokens de sesión |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador inicial, creado al arrancar si no existe |
| `PORT`, `FRONTEND_URL` | Puerto del backend y origen del frontend |
| `GOOGLE_*` | Credenciales de Google Calendar |
| `TEST_DATABASE_URL` | Base exclusiva para pruebas de integración (opcional) |

### 3. Crear el esquema

```bash
npm --prefix backend run migration:run
```

### 4. Ejecutar

En dos terminales:

```bash
npm run dev:backend    # http://localhost:4000
npm run dev:frontend   # http://localhost:5173
```

El estado del backend y de la base de datos se consulta en `http://localhost:4000/api/health`.

## API

| Ruta base | Contenido |
|---|---|
| `/api/auth` | Inicio de sesión |
| `/api/usuarios` | Usuarios (solo administrador) |
| `/api/clientes` | Clientes |
| `/api/citas` | Citas, disponibilidad y cambios de estado |
| `/api/google` | Autorización de Google Calendar |

Salvo el inicio de sesión y la respuesta de autorización de Google, las rutas requieren un token.

## Google Calendar

Las citas se publican en el calendario principal de la cuenta autorizada. La base de datos es la fuente de verdad: si Google falla, la cita se guarda igual y queda marcada como `FAILED`.

Para obtener el refresh token:

1. En Google Cloud, activa Google Calendar API y crea un cliente OAuth de tipo aplicación web.
2. Agrega `https://developers.google.com/oauthplayground` como URI de redirección autorizada.
3. En [OAuth Playground](https://developers.google.com/oauthplayground), abre la configuración, activa el uso de credenciales propias e ingresa el client ID y el client secret.
4. Autoriza el permiso `https://www.googleapis.com/auth/calendar.events` e intercambia el código por los tokens.
5. Copia el refresh token en `GOOGLE_REFRESH_TOKEN` y reinicia el backend.

Si la pantalla de consentimiento está en modo de prueba, Google vence el refresh token a los 7 días.

## Pruebas

```bash
npm --prefix backend run test:run   # una sola ejecución
npm --prefix backend run test       # modo observación
```

Las pruebas de integración se omiten si no existe `TEST_DATABASE_URL`. Esa base debe tener el esquema al día y estar en un servidor distinto al de `DATABASE_URL`, por ejemplo una rama de Neon. Google Calendar se simula, así que las pruebas no tocan calendarios reales.
