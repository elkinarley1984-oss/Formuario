# 🏭 Sistema de Control de Producción

Sistema web completo para control de producción industrial, con gestión de líneas, operarios, productos, lotes y paradas en tiempo real.

![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![React](https://img.shields.io/badge/React-18+-blue)
![MySQL](https://img.shields.io/badge/MySQL-8+-orange)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4+-purple)

## ✨ Características

- **🔐 Multiusuario con roles**: Admin, Supervisor, Operario
- **📊 Dashboard en tiempo real**: Monitoreo de líneas de producción
- **⏱️ Control de producción**: Iniciar, pausar, reanudar y finalizar
- **⏸️ Gestión de paradas**: Registro con motivos predefinidos
- **👥 Gestión de operarios**: CRUD + importación CSV
- **📦 Catálogo de productos**: CRUD + importación CSV
- **📋 Gestión de lotes**: Trazabilidad completa
- **📈 Reportes**: Exportación a Excel
- **🔄 WebSockets**: Actualizaciones en tiempo real
- **📱 Responsive**: Diseño adaptable a cualquier dispositivo

## 🛠️ Tecnologías

### Backend
- Node.js + Express
- Socket.IO (tiempo real)
- MySQL (base de datos)
- JWT (autenticación)
- Multer (carga de archivos)
- XLSX (exportación Excel)

### Frontend
- React 18 + Vite
- TailwindCSS
- Zustand (estado global)
- React Router v6
- Socket.IO Client
- React Hot Toast

## 📋 Requisitos Previos

- **Node.js** 18 o superior
- **MySQL** 8 o superior
- **npm** o **yarn**

## 🚀 Instalación

### 1. Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd Formulario
```

### 2. Configurar la base de datos

1. Crear la base de datos en MySQL:

```sql
CREATE DATABASE produccion_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

2. Ejecutar el script SQL:

```bash
mysql -u root -p produccion_db < backend/database/schema.sql
```

### 3. Configurar variables de entorno

Crear archivo `backend/.env`:

```env
# Servidor
PORT=3001
NODE_ENV=development

# Base de datos MySQL
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=produccion_db

# JWT
JWT_SECRET=tu_clave_secreta_muy_segura_cambiar_en_produccion
JWT_EXPIRES_IN=24h

# Frontend URL (para CORS)
FRONTEND_URL=http://localhost:5173
```

### 4. Instalar dependencias

```bash
# Instalar todas las dependencias
npm run install:all

# O manualmente:
npm install
cd backend && npm install
cd ../frontend && npm install
```

### 5. Iniciar la aplicación

```bash
# Desarrollo (backend + frontend simultáneamente)
npm run dev

# O por separado:
npm run dev:backend   # Terminal 1
npm run dev:frontend  # Terminal 2
```

### 6. Acceder a la aplicación

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3001/api

## 👤 Credenciales por defecto

```
Usuario: admin
Contraseña: admin123
```

## 📁 Estructura del Proyecto

```
Formulario/
├── backend/
│   ├── database/
│   │   └── schema.sql          # Script de base de datos
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js     # Configuración MySQL
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js
│   │   │   └── validation.middleware.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── operarios.routes.js
│   │   │   ├── productos.routes.js
│   │   │   ├── lineas.routes.js
│   │   │   ├── lotes.routes.js
│   │   │   ├── produccion.routes.js
│   │   │   ├── paradas.routes.js
│   │   │   ├── import.routes.js
│   │   │   └── export.routes.js
│   │   ├── utils/
│   │   │   └── logger.js
│   │   └── index.js            # Punto de entrada
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CSVImport.jsx
│   │   │   ├── DataTable.jsx
│   │   │   ├── LoadingSpinner.jsx
│   │   │   └── Modal.jsx
│   │   ├── layouts/
│   │   │   ├── AuthLayout.jsx
│   │   │   └── MainLayout.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Produccion.jsx
│   │   │   ├── Operarios.jsx
│   │   │   ├── Productos.jsx
│   │   │   ├── Lineas.jsx
│   │   │   ├── Lotes.jsx
│   │   │   ├── Reportes.jsx
│   │   │   └── Usuarios.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   └── socket.js
│   │   ├── store/
│   │   │   ├── authStore.js
│   │   │   └── produccionStore.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
├── package.json
└── README.md
```

## 🔌 API Endpoints

### Autenticación
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/auth/login` | Iniciar sesión |
| POST | `/api/auth/register` | Registrar usuario (admin) |
| GET | `/api/auth/me` | Obtener usuario actual |
| GET | `/api/auth/users` | Listar usuarios (admin) |
| PUT | `/api/auth/users/:id` | Actualizar usuario (admin) |

### Operarios
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/operarios` | Listar operarios |
| GET | `/api/operarios/:id` | Obtener operario |
| POST | `/api/operarios` | Crear operario |
| PUT | `/api/operarios/:id` | Actualizar operario |
| DELETE | `/api/operarios/:id` | Eliminar operario |

### Productos
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/productos` | Listar productos |
| GET | `/api/productos/:id` | Obtener producto |
| GET | `/api/productos/codigo/:codigo` | Buscar por código |
| POST | `/api/productos` | Crear producto |
| PUT | `/api/productos/:id` | Actualizar producto |
| DELETE | `/api/productos/:id` | Eliminar producto |

### Líneas de Producción
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/lineas` | Listar líneas |
| GET | `/api/lineas/:id` | Obtener línea |
| GET | `/api/lineas/:id/estado-actual` | Estado actual de línea |
| POST | `/api/lineas` | Crear línea |
| PUT | `/api/lineas/:id` | Actualizar línea |
| DELETE | `/api/lineas/:id` | Eliminar línea |

### Producción
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/produccion` | Listar producciones |
| GET | `/api/produccion/:id` | Obtener producción |
| POST | `/api/produccion` | Crear producción |
| POST | `/api/produccion/:id/iniciar` | Iniciar producción |
| POST | `/api/produccion/:id/pausar` | Pausar producción |
| POST | `/api/produccion/:id/reanudar` | Reanudar producción |
| POST | `/api/produccion/:id/finalizar` | Finalizar producción |
| PUT | `/api/produccion/:id/cantidad` | Actualizar cantidad |

### Paradas
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/paradas` | Listar paradas |
| GET | `/api/paradas/motivos` | Listar motivos |
| POST | `/api/paradas` | Registrar parada |
| PUT | `/api/paradas/:id/cerrar` | Cerrar parada |

### Importación/Exportación
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/import/operarios` | Importar operarios CSV |
| POST | `/api/import/productos` | Importar productos CSV |
| GET | `/api/import/template/:tipo` | Descargar plantilla CSV |
| GET | `/api/export/produccion` | Exportar a Excel |
| GET | `/api/export/operarios` | Exportar operarios |
| GET | `/api/export/productos` | Exportar productos |

## 📊 Motivos de Parada Predefinidos

- Almuerzo
- Desayuno
- Pausas Activas
- Mantenimiento
- Descuadre
- Falta de Material
- Problema Técnico
- Cambio de Turno
- Revisión de Calidad
- Otro

## 🔒 Roles y Permisos

| Funcionalidad | Admin | Supervisor | Operario |
|---------------|:-----:|:----------:|:--------:|
| Ver dashboard | ✅ | ✅ | ✅ |
| Gestionar producción | ✅ | ✅ | ✅* |
| Crear/editar operarios | ✅ | ✅ | ❌ |
| Crear/editar productos | ✅ | ✅ | ❌ |
| Gestionar líneas | ✅ | ❌ | ❌ |
| Ver reportes | ✅ | ✅ | ❌ |
| Exportar datos | ✅ | ✅ | ❌ |
| Gestionar usuarios | ✅ | ❌ | ❌ |
| Importar CSV | ✅ | ✅ | ❌ |

*Operario solo puede gestionar producción en su línea asignada

## 🔄 WebSocket Events

### Cliente → Servidor
- `join-linea`: Unirse a sala de línea
- `leave-linea`: Salir de sala de línea

### Servidor → Cliente
- `produccion-created`: Nueva producción creada
- `produccion-started`: Producción iniciada
- `produccion-paused`: Producción pausada
- `produccion-resumed`: Producción reanudada
- `produccion-finished`: Producción finalizada
- `cantidad-updated`: Cantidad actualizada
- `parada-created`: Parada registrada
- `parada-closed`: Parada cerrada
- `produccion-update`: Actualización general

## 📝 Formato CSV para Importación

### Operarios
```csv
cedula,nombre,apellido,cargo
1234567890,Juan,Pérez,Operador
0987654321,María,García,Supervisor
```

### Productos
```csv
codigo,nombre,presentacion,marca
PROD001,Producto Ejemplo,500g,MarcaX
PROD002,Otro Producto,1kg,MarcaY
```

## 🐛 Solución de Problemas

### Error de conexión a MySQL
- Verificar que MySQL esté corriendo
- Verificar credenciales en `.env`
- Verificar que la base de datos exista

### Error de CORS
- Verificar `FRONTEND_URL` en `.env`
- Reiniciar el servidor backend

### WebSocket no conecta
- Verificar que el backend esté corriendo
- Verificar la URL del socket en el frontend

## 📄 Licencia

MIT License - Libre para uso personal y comercial.

## 👨‍💻 Autor

Desarrollado con ❤️ para optimizar procesos de producción industrial.

