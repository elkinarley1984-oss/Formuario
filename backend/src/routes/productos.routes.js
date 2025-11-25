const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { pool } = require('../config/database');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// Validaciones
const productoValidation = [
  body('codigo').notEmpty().withMessage('El código es requerido'),
  body('nombre').notEmpty().withMessage('El nombre es requerido')
];

// GET /api/productos
router.get('/', authenticate, async (req, res) => {
  try {
    const { activo, search } = req.query;
    
    let query = 'SELECT * FROM productos WHERE 1=1';
    const params = [];

    if (activo !== undefined) {
      query += ' AND activo = ?';
      params.push(activo === 'true');
    }

    if (search) {
      query += ' AND (nombre LIKE ? OR codigo LIKE ? OR marca LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    query += ' ORDER BY nombre';

    const [productos] = await pool.execute(query, params);

    res.json({
      success: true,
      data: productos
    });
  } catch (error) {
    logger.error('Error obteniendo productos:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/productos/codigo/:codigo
router.get('/codigo/:codigo', authenticate, async (req, res) => {
  try {
    const [productos] = await pool.execute(
      'SELECT * FROM productos WHERE codigo = ? AND activo = TRUE',
      [req.params.codigo]
    );

    if (productos.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado'
      });
    }

    res.json({
      success: true,
      data: productos[0]
    });
  } catch (error) {
    logger.error('Error obteniendo producto por código:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/productos/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [productos] = await pool.execute(
      'SELECT * FROM productos WHERE id = ?',
      [req.params.id]
    );

    if (productos.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado'
      });
    }

    res.json({
      success: true,
      data: productos[0]
    });
  } catch (error) {
    logger.error('Error obteniendo producto:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/productos
router.post('/', authenticate, authorize('admin', 'supervisor'), productoValidation, handleValidationErrors, async (req, res) => {
  try {
    const { codigo, nombre, presentacion, marca, descripcion, unidad_medida } = req.body;

    // Verificar si el código ya existe
    const [existing] = await pool.execute(
      'SELECT id FROM productos WHERE codigo = ?',
      [codigo]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe un producto con este código'
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO productos (codigo, nombre, presentacion, marca, descripcion, unidad_medida) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [codigo, nombre, presentacion || null, marca || null, descripcion || null, unidad_medida || 'unidad']
    );

    logger.info(`Producto ${codigo} creado por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('producto-created', { id: result.insertId, codigo, nombre });

    res.status(201).json({
      success: true,
      message: 'Producto creado exitosamente',
      data: {
        id: result.insertId,
        codigo,
        nombre,
        presentacion,
        marca,
        descripcion,
        unidad_medida
      }
    });
  } catch (error) {
    logger.error('Error creando producto:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// PUT /api/productos/:id
router.put('/:id', authenticate, authorize('admin', 'supervisor'), async (req, res) => {
  try {
    const { id } = req.params;
    const { codigo, nombre, presentacion, marca, descripcion, unidad_medida, activo } = req.body;

    // Verificar si existe
    const [existing] = await pool.execute(
      'SELECT id FROM productos WHERE id = ?',
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado'
      });
    }

    // Verificar si el código ya existe en otro producto
    const [duplicate] = await pool.execute(
      'SELECT id FROM productos WHERE codigo = ? AND id != ?',
      [codigo, id]
    );

    if (duplicate.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe otro producto con este código'
      });
    }

    await pool.execute(
      `UPDATE productos SET codigo = ?, nombre = ?, presentacion = ?, marca = ?, 
       descripcion = ?, unidad_medida = ?, activo = ? WHERE id = ?`,
      [codigo, nombre, presentacion, marca, descripcion, unidad_medida, activo !== false, id]
    );

    logger.info(`Producto ${id} actualizado por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('producto-updated', { id, codigo, nombre });

    res.json({
      success: true,
      message: 'Producto actualizado exitosamente'
    });
  } catch (error) {
    logger.error('Error actualizando producto:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// DELETE /api/productos/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar si está en uso
    const [inUse] = await pool.execute(
      'SELECT COUNT(*) as count FROM producciones WHERE producto_id = ?',
      [id]
    );

    if (inUse[0].count > 0) {
      await pool.execute(
        'UPDATE productos SET activo = FALSE WHERE id = ?',
        [id]
      );

      return res.json({
        success: true,
        message: 'Producto desactivado (tiene producciones asociadas)'
      });
    }

    await pool.execute('DELETE FROM productos WHERE id = ?', [id]);

    logger.info(`Producto ${id} eliminado por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('producto-deleted', { id });

    res.json({
      success: true,
      message: 'Producto eliminado exitosamente'
    });
  } catch (error) {
    logger.error('Error eliminando producto:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

module.exports = router;

