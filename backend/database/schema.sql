-- =====================================================
-- SISTEMA DE CONTROL DE PRODUCCIÓN - ESQUEMA DE BD
-- =====================================================

-- Crear base de datos si no existe
CREATE DATABASE IF NOT EXISTS produccion_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE produccion_db;

-- =====================================================
-- TABLA: usuarios (para autenticación y roles)
-- =====================================================
CREATE TABLE IF NOT EXISTS usuarios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    rol ENUM('admin', 'supervisor', 'operario') NOT NULL DEFAULT 'operario',
    linea_asignada INT NULL,
    activo BOOLEAN DEFAULT TRUE,
    ultimo_acceso DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_rol (rol),
    INDEX idx_activo (activo)
);

-- =====================================================
-- TABLA: lineas (líneas de producción)
-- =====================================================
CREATE TABLE IF NOT EXISTS lineas (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    capacidad_hora INT DEFAULT 0,
    estado ENUM('activa', 'inactiva', 'mantenimiento') DEFAULT 'activa',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_estado (estado)
);

-- =====================================================
-- TABLA: operarios
-- =====================================================
CREATE TABLE IF NOT EXISTS operarios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cedula VARCHAR(20) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    cargo VARCHAR(100),
    telefono VARCHAR(20),
    email VARCHAR(100),
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_cedula (cedula),
    INDEX idx_activo (activo)
);

-- =====================================================
-- TABLA: productos
-- =====================================================
CREATE TABLE IF NOT EXISTS productos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    nombre VARCHAR(200) NOT NULL,
    presentacion VARCHAR(100),
    marca VARCHAR(100),
    descripcion TEXT,
    unidad_medida VARCHAR(20) DEFAULT 'unidad',
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_codigo (codigo),
    INDEX idx_activo (activo)
);

-- =====================================================
-- TABLA: lotes
-- =====================================================
CREATE TABLE IF NOT EXISTS lotes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    numero_lote VARCHAR(50) NOT NULL UNIQUE,
    producto_id INT NOT NULL,
    fecha_fabricacion DATE,
    fecha_vencimiento DATE,
    observaciones TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT,
    INDEX idx_numero_lote (numero_lote)
);

-- =====================================================
-- TABLA: producciones (registro principal de producción)
-- =====================================================
CREATE TABLE IF NOT EXISTS producciones (
    id INT PRIMARY KEY AUTO_INCREMENT,
    linea_id INT NOT NULL,
    lote_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad_programada INT NOT NULL DEFAULT 0,
    cantidad_producida INT DEFAULT 0,
    cantidad_defectuosa INT DEFAULT 0,
    fecha_inicio DATETIME NULL,
    fecha_fin DATETIME NULL,
    estado ENUM('pendiente', 'en_progreso', 'pausada', 'completada', 'cancelada') DEFAULT 'pendiente',
    observaciones TEXT,
    usuario_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (linea_id) REFERENCES lineas(id) ON DELETE RESTRICT,
    FOREIGN KEY (lote_id) REFERENCES lotes(id) ON DELETE RESTRICT,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT,
    INDEX idx_estado (estado),
    INDEX idx_fecha_inicio (fecha_inicio),
    INDEX idx_linea_estado (linea_id, estado)
);

-- =====================================================
-- TABLA: produccion_operarios (relación N:M)
-- =====================================================
CREATE TABLE IF NOT EXISTS produccion_operarios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    produccion_id INT NOT NULL,
    operario_id INT NOT NULL,
    posicion INT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (produccion_id) REFERENCES producciones(id) ON DELETE CASCADE,
    FOREIGN KEY (operario_id) REFERENCES operarios(id) ON DELETE RESTRICT,
    UNIQUE KEY unique_produccion_operario (produccion_id, operario_id),
    INDEX idx_produccion (produccion_id)
);

-- =====================================================
-- TABLA: motivos_parada (catálogo de motivos)
-- =====================================================
CREATE TABLE IF NOT EXISTS motivos_parada (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    descripcion TEXT,
    color VARCHAR(7) DEFAULT '#6B7280',
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLA: paradas (eventos de parada)
-- =====================================================
CREATE TABLE IF NOT EXISTS paradas (
    id INT PRIMARY KEY AUTO_INCREMENT,
    produccion_id INT NOT NULL,
    motivo_id INT NOT NULL,
    fecha_inicio DATETIME NOT NULL,
    fecha_fin DATETIME NULL,
    duracion_minutos INT DEFAULT 0,
    observaciones TEXT,
    estado ENUM('en_curso', 'cerrada') DEFAULT 'en_curso',
    usuario_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (produccion_id) REFERENCES producciones(id) ON DELETE CASCADE,
    FOREIGN KEY (motivo_id) REFERENCES motivos_parada(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT,
    INDEX idx_produccion (produccion_id),
    INDEX idx_estado (estado),
    INDEX idx_fecha (fecha_inicio)
);

-- =====================================================
-- TABLA: logs (auditoría del sistema)
-- =====================================================
CREATE TABLE IF NOT EXISTS logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    usuario_id INT,
    accion VARCHAR(100) NOT NULL,
    tabla_afectada VARCHAR(50),
    registro_id INT,
    datos_anteriores JSON,
    datos_nuevos JSON,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_usuario (usuario_id),
    INDEX idx_accion (accion),
    INDEX idx_fecha (created_at)
);

-- =====================================================
-- DATOS INICIALES
-- =====================================================

-- Insertar motivos de parada predefinidos
INSERT IGNORE INTO motivos_parada (nombre, descripcion, color) VALUES
('Almuerzo', 'Parada por hora de almuerzo', '#10B981'),
('Desayuno', 'Parada por hora de desayuno', '#10B981'),
('Pausas Activas', 'Pausas para ejercicios y descanso', '#3B82F6'),
('Mantenimiento', 'Mantenimiento preventivo o correctivo', '#F59E0B'),
('Descuadre', 'Ajuste de máquinas o procesos', '#8B5CF6'),
('Falta de Material', 'Espera por materiales o insumos', '#EF4444'),
('Problema Técnico', 'Falla técnica en equipos', '#EF4444'),
('Cambio de Turno', 'Transición entre turnos de trabajo', '#6366F1'),
('Revisión de Calidad', 'Inspección de calidad del producto', '#14B8A6'),
('Otro', 'Otros motivos no especificados', '#6B7280');

-- Insertar usuario administrador por defecto (password: admin123)
INSERT IGNORE INTO usuarios (username, email, password, nombre, apellido, rol) VALUES
('admin', 'admin@produccion.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Administrador', 'Sistema', 'admin');

-- Insertar líneas de producción de ejemplo
INSERT IGNORE INTO lineas (nombre, descripcion, capacidad_hora) VALUES
('Línea 1', 'Línea principal de producción', 500),
('Línea 2', 'Línea secundaria de producción', 400),
('Línea 3', 'Línea de empaque', 600);

