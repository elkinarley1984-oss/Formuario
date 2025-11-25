const express = require('express');
const router = express.Router();
const multer = require('multer');
const { parse } = require('csv-parse');
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

// Configurar multer para subida de archivos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', '..', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + '.csv');
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos CSV'), false);
    }
  },
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB
  }
});

// Función para parsear CSV
const parseCSV = (filePath) => {
  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true
      }))
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results))
      .on('error', (error) => reject(error));
  });
};

// POST /api/import/operarios
router.post('/operarios', authenticate, authorize('admin', 'supervisor'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No se proporcionó archivo CSV'
      });
    }

    const data = await parseCSV(req.file.path);
    
    // Validar columnas requeridas
    const requiredColumns = ['cedula', 'nombre', 'apellido'];
    const columns = Object.keys(data[0] || {}).map(c => c.toLowerCase());
    
    for (const col of requiredColumns) {
      if (!columns.includes(col)) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({
          success: false,
          message: `Columna requerida no encontrada: ${col}`
        });
      }
    }

    let insertados = 0;
    let actualizados = 0;
    let errores = [];

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      try {
        // Normalizar nombres de columnas
        const cedula = row.cedula || row.Cedula || row.CEDULA;
        const nombre = row.nombre || row.Nombre || row.NOMBRE;
        const apellido = row.apellido || row.Apellido || row.APELLIDO;
        const cargo = row.cargo || row.Cargo || row.CARGO || null;

        if (!cedula || !nombre || !apellido) {
          errores.push({ fila: i + 2, error: 'Datos incompletos' });
          continue;
        }

        // Verificar si existe
        const [existing] = await pool.execute(
          'SELECT id FROM operarios WHERE cedula = ?',
          [cedula]
        );

        if (existing.length > 0) {
          // Actualizar
          await pool.execute(
            'UPDATE operarios SET nombre = ?, apellido = ?, cargo = ? WHERE cedula = ?',
            [nombre, apellido, cargo, cedula]
          );
          actualizados++;
        } else {
          // Insertar
          await pool.execute(
            'INSERT INTO operarios (cedula, nombre, apellido, cargo) VALUES (?, ?, ?, ?)',
            [cedula, nombre, apellido, cargo]
          );
          insertados++;
        }
      } catch (error) {
        errores.push({ fila: i + 2, error: error.message });
      }
    }

    // Eliminar archivo temporal
    fs.unlinkSync(req.file.path);

    logger.info(`Importación de operarios: ${insertados} insertados, ${actualizados} actualizados por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('operarios-imported', { insertados, actualizados });

    res.json({
      success: true,
      message: 'Importación completada',
      data: {
        total: data.length,
        insertados,
        actualizados,
        errores: errores.length,
        detalleErrores: errores.slice(0, 10)
      }
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    logger.error('Error importando operarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error procesando archivo CSV'
    });
  }
});

// POST /api/import/productos
router.post('/productos', authenticate, authorize('admin', 'supervisor'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No se proporcionó archivo CSV'
      });
    }

    const data = await parseCSV(req.file.path);
    
    // Validar columnas requeridas
    const requiredColumns = ['codigo', 'nombre'];
    const columns = Object.keys(data[0] || {}).map(c => c.toLowerCase());
    
    for (const col of requiredColumns) {
      if (!columns.includes(col)) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({
          success: false,
          message: `Columna requerida no encontrada: ${col}`
        });
      }
    }

    let insertados = 0;
    let actualizados = 0;
    let errores = [];

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      try {
        // Normalizar nombres de columnas
        const codigo = row.codigo || row.Codigo || row.CODIGO;
        const nombre = row.nombre || row.Nombre || row.NOMBRE;
        const presentacion = row.presentacion || row.Presentacion || row.PRESENTACION || null;
        const marca = row.marca || row.Marca || row.MARCA || null;

        if (!codigo || !nombre) {
          errores.push({ fila: i + 2, error: 'Datos incompletos' });
          continue;
        }

        // Verificar si existe
        const [existing] = await pool.execute(
          'SELECT id FROM productos WHERE codigo = ?',
          [codigo]
        );

        if (existing.length > 0) {
          // Actualizar
          await pool.execute(
            'UPDATE productos SET nombre = ?, presentacion = ?, marca = ? WHERE codigo = ?',
            [nombre, presentacion, marca, codigo]
          );
          actualizados++;
        } else {
          // Insertar
          await pool.execute(
            'INSERT INTO productos (codigo, nombre, presentacion, marca) VALUES (?, ?, ?, ?)',
            [codigo, nombre, presentacion, marca]
          );
          insertados++;
        }
      } catch (error) {
        errores.push({ fila: i + 2, error: error.message });
      }
    }

    // Eliminar archivo temporal
    fs.unlinkSync(req.file.path);

    logger.info(`Importación de productos: ${insertados} insertados, ${actualizados} actualizados por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('productos-imported', { insertados, actualizados });

    res.json({
      success: true,
      message: 'Importación completada',
      data: {
        total: data.length,
        insertados,
        actualizados,
        errores: errores.length,
        detalleErrores: errores.slice(0, 10)
      }
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    logger.error('Error importando productos:', error);
    res.status(500).json({
      success: false,
      message: 'Error procesando archivo CSV'
    });
  }
});

// GET /api/import/template/:tipo
router.get('/template/:tipo', authenticate, (req, res) => {
  const { tipo } = req.params;
  
  let content = '';
  let filename = '';

  switch (tipo) {
    case 'operarios':
      content = 'cedula,nombre,apellido,cargo\n1234567890,Juan,Pérez,Operador\n0987654321,María,García,Supervisor';
      filename = 'plantilla_operarios.csv';
      break;
    case 'productos':
      content = 'codigo,nombre,presentacion,marca\nPROD001,Producto Ejemplo,500g,MarcaX\nPROD002,Otro Producto,1kg,MarcaY';
      filename = 'plantilla_productos.csv';
      break;
    default:
      return res.status(400).json({
        success: false,
        message: 'Tipo de plantilla no válido'
      });
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
  res.send(content);
});

module.exports = router;

