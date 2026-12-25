# GymTrack — Sistema de Gestión de Gimnasio con Microservicios

> **Proyecto Final — Desarrollo de Software III**
> Programa: Tecnología en Sistemas | Docente: Mg(c). Juan Pablo Pinillos Reina

GymTrack es una plataforma web integral para la gestión de gimnasios, construida con **arquitectura de microservicios**, **API Gateway nginx**, backend **Laravel (PHP 8.2)**, frontend **React (Vite)** y despliegue completo con **Docker**.

---

## 🚀 Levantar el sistema (con Docker)

```bash
# 1. Crea tu archivo de claves (solo la primera vez) y llena APP_KEY, JWT_SECRET y EVENTOS_INTERNAL_KEY
cp .env.example .env

# 2. Levantar TODO el sistema con un solo comando
docker compose up --build
```

Las claves secretas **no están en el repositorio**: docker-compose las lee del `.env` de la raíz y no arranca si faltan. `.env.example` explica cómo generarlas. La clave de Gemini (`GEMINI_API_KEY`), los datos de correo (`MAIL_*`) y Mercado Pago (`MERCADOPAGO_*`) se leen de `backend/.env` (o del `.env` de la raíz, que tiene prioridad). Ningún archivo `.env` se sube a git.

No hace falta ningún paso manual adicional:

- MySQL importa automáticamente `database/gym_track_db.sql` la **primera vez** que se crea el volumen.
- El backend espera a MySQL, ejecuta `php artisan migrate --force` y crea las cuentas de demostración (`DemoUsersSeeder`).
- Para **reiniciar la base de datos desde cero** (vuelve a importar el SQL): `docker compose down -v && docker compose up --build`.

✅ La aplicación estará disponible en: **http://localhost:8080**
🗄️ MySQL queda expuesto en el puerto **3307** del equipo (usuario `gymtrack`, contraseña `gymtrack_pass`, base `gym_track_db`).

---

## 🔐 Credenciales de prueba

| Rol | Email | Contraseña |
|---|---|---|
| Administrador | demo.admin@gymtrack.com | password123 |
| Entrenador | demo.entrenador@gymtrack.com | password123 |
| Cliente | demo.cliente@gymtrack.com | password123 |

> El registro público solo permite crear cuentas de **cliente** o **entrenador**. Los entrenadores registrados quedan pendientes hasta que un administrador los apruebe en la pestaña *Solicitudes*.

---

## 🏗️ Arquitectura de Microservicios

```
                      ┌─────────────────────────────────────┐
   👤 Usuario  ──────►│   API GATEWAY (nginx) — :8080        │
   (Browser)          │   Punto único de entrada al sistema  │
                      └───────────────┬─────────────────────┘
                                      │
              ┌───────────────────────┼────────────────────────┐
              │                       │                        │
              ▼                       ▼                        ▼
   ┌─────────────────┐    ┌──────────────────────┐  ┌──────────────────┐
   │ Frontend React  │    │  Backend Laravel     │  │  Microservicios  │
   │ nginx — :80     │    │  PHP 8.2 — :80       │  │  Node.js         │
   └─────────────────┘    │  Clientes · Rutinas  │  │                  │
                          │  Pagos · Métricas    │  │ Auth/Users :3009 │
                          │  Logros · Hitos      │  │ Acceso QR :3007  │
                          └──────────┬───────────┘  │ Calculadora :3000│
                                     │              │ Chat :3006       │
                                     ▼              │ Notific. :3005   │
                             ┌──────────────┐       │ Reportes :5001   │
                             │  MySQL 8.0   │       │ Rutinas IA :3008 │
                             │ gym_track_db │       └──────────────────┘
                             └──────────────┘
```

---

## 🐳 Servicios Docker

| Contenedor | Imagen base | Puerto externo | Descripción |
|---|---|---|---|
| `gymtrack-gateway` | nginx:alpine | **8080** | API Gateway (único acceso público) |
| `gymtrack-backend` | php:8.2-apache | — | Backend Laravel (API REST) |
| `gymtrack-frontend` | nginx:alpine | — | Frontend React (SPA) |
| `gymtrack-mysql` | mysql:8.0 | 3307 | Base de datos principal |
| `gymtrack-auth` | node:20-alpine | — | MS Usuarios y Autenticación (JWT) |
| `gymtrack-acceso` | node:20-alpine | — | MS Acceso QR |
| `gymtrack-calculadora` | node:20-alpine | — | MS Calculadora IMC/Calorías |
| `gymtrack-chat` | node:20-alpine | — | MS Chat en tiempo real |
| `gymtrack-notificaciones` | node:20-alpine | — | MS Notificaciones |
| `gymtrack-reportes` | node:20-alpine | — | MS Reportes PDF/Excel |
| `gymtrack-rutinas` | node:20-alpine | — | MS Rutinas con IA (Gemini) |

---

## 📁 Estructura del Proyecto

```
gymtrack/
├── backend/                    # Laravel PHP 8.2 — API REST principal
│   ├── app/Http/Controllers/API/  # 18 controladores REST
│   ├── database/migrations/    # 31 migraciones
│   └── Dockerfile
├── frontend/                   # React + Vite — SPA
│   ├── src/vistas/             # Paneles por rol
│   ├── nginx.conf
│   └── Dockerfile
├── gateway/                    # API Gateway nginx
│   ├── nginx.conf              # Enrutamiento a microservicios
│   └── Dockerfile
├── microservicio-auth/         # Usuarios y Autenticación JWT
├── microservicio-acceso/       # Control QR de acceso
├── microservicio-calculadora/  # IMC y calorías
├── microservicio-chat/         # Socket.IO chat en tiempo real
├── microservicio-notificaciones/
├── microservicio-reportes/     # PDF y Excel con PDFKit + ExcelJS
├── microservicio-rutinas/      # Generación IA con Gemini API
├── database/
│   └── gym_track_db.sql        # Esquema y datos (se importa solo)
├── docker-compose.yml          # Orquestación completa
└── DOCUMENTO_PROYECTO_FINAL.md # Documentación del proyecto
```

---

## 🛠️ Tecnologías Utilizadas

| Categoría | Tecnología |
|---|---|
| Backend principal | PHP 8.2 + Laravel 12 + Sanctum |
| Frontend | React 18 + Vite + Lucide Icons |
| Microservicios | Node.js 20 + Express |
| Chat en tiempo real | Socket.IO |
| Reportes | PDFKit + ExcelJS |
| Acceso QR | QRCode.js |
| Inteligencia Artificial | Google Gemini API |
| Base de datos | MySQL 8.0 |
| API Gateway | nginx |
| Contenedorización | Docker + Docker Compose |
| Control de versiones | Git + GitHub |

---

## 📋 Requisitos del Enunciado — Cumplimiento

| Requisito | Estado |
|---|---|
| Arquitectura microservicios | ✅ 8 servicios independientes |
| Patrón API Gateway | ✅ nginx como gateway en :8080 |
| Patrón DTO + Services + Repository | ✅ Eloquent ORM + 18 controllers |
| Mínimo 3 microservicios en contenedores separados | ✅ 8 microservicios (incluye Auth, Dominio y Secundarios) |
| Mínimo 4 tablas con FK | ✅ 15 tablas relacionadas |
| CRUD completo en 3 entidades | ✅ Clientes, Rutinas, Métricas |
| API REST 100% funcional | ✅ 40+ endpoints documentados |
| Frontend con listado, formulario y menú | ✅ React con 3 paneles por rol |
| Dockerfile para cada microservicio | ✅ 9 Dockerfiles |
| docker-compose.yml funcionando | ✅ 10 servicios orquestados |
| Script SQL con datos iniciales | ✅ database/gym_track_db.sql |
| Repositorio Git en GitHub | ✅ |
| Documento del proyecto (PDF) | ✅ DOCUMENTO_PROYECTO_FINAL.md |

---

## 📚 Documentación

Ver [DOCUMENTO_PROYECTO_FINAL.md](./DOCUMENTO_PROYECTO_FINAL.md) para la documentación completa del proyecto con:
- Descripción del problema
- Objetivos general y específicos
- Justificación
- Patrones de microservicios utilizados
- Diagrama de arquitectura
- Estructura de base de datos
- Ejemplos de CRUD con JSON
- Instrucciones de despliegue
- Conclusiones, dificultades y aprendizajes

---

## 💳 Planes de membresía y beneficios

Todos los planes incluyen el **asistente IA** (FitBot, rutina IA y plan de alimentación IA). Los planes superiores suman beneficios. El catálogo vive en `backend/app/Services/PlanMembresia.php` y se expone en `GET /api/planes`.

| Beneficio | Mensual ($180.000) | Trimestral ($480.000) | Anual ($1.680.000) |
|---|---|---|---|
| Asistente IA (FitBot, rutina, alimentación) | ✅ | ✅ | ✅ |
| Acceso, métricas, logros y racha | ✅ | ✅ | ✅ |
| Clases grupales reservadas a la vez | 2 | 5 | Ilimitadas |
| Objetivos activos | 3 | 10 | Ilimitados |
| Estadísticas avanzadas por ejercicio | ❌ | ✅ | ✅ |
| Revisión de rutina por entrenador | ❌ | ✅ | ✅ |
| Seguimiento nutricional con entrenador | ❌ | ❌ | ✅ |
| Precio por mes | $180.000 | $160.000 (-11%) | $140.000 (-22%) |

El plan del cliente se guarda en `clientes.plan_membresia` al aprobarse el pago (Mercado Pago, tarjeta o transferencia validada) y el administrador puede cambiarlo desde *Miembros*. Las restricciones se validan en el backend (respuesta 403 con `codigo: plan_sin_beneficio`).

## 👥 Funciones por rol (resumen)

**Cliente:** panel de inicio con racha y rutina del día, rutina semanal generada con IA (Gemini), registro de entrenamientos, objetivos y logros, plan de alimentación con IA, catálogo de ejercicios con favoritos, **reserva de clases grupales**, perfil con métricas corporales, pase de acceso QR y renovación de membresía.

**Entrenador:** dashboard con datos reales (ingresos, clientes activos, clases, actividad semanal), gestión de clientes e información de salud, invitación de clientes por correo, historial de entrenamientos, plan nutricional de cada cliente, mis clases (cambiar estado), estadísticas y certificaciones, edición de perfil profesional.

**Administrador:** estadísticas generales, miembros (crear, editar, extender membresía, activar/desactivar, filtros), clases (crear, editar, eliminar, cambiar estado, ocupación real), ingresos (aprobar o rechazar pagos, exportar PDF/Excel/CSV) y solicitudes de entrenadores.

Todas las rutas de la API están protegidas por rol (middleware `role`): un cliente no puede usar endpoints de entrenador o administrador, y viceversa.
