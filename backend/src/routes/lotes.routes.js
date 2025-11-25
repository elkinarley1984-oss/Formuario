const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { pool } = require('../config/database');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// Validaciones
const loteValidation = [
  body('numero_lote').notEmpty().withMessage('El número de lote es requerido'),
  body('producto_id').isInt().withMessage('El producto es requerido')
];

// GET /api/lotes
router.get('/', authenticate, async (req, res) => {
  try {
    const { producto_id, search } = req.query;
    
    let query = `
      SELECT l.*, p.codigo as producto_codigo, p.nombre as producto_nombre
      FROM lotes l
      LEFT JOIN productos p ON l.producto_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (producto_id) {
      query += ' AND l.producto_id = ?';
      params.push(producto_id);
    }

    if (search) {
      query += ' AND l.numero_lote LIKE ?';
      params.push(`%${search}%`);
    }

    query += ' ORDER BY l.created_at DESC';

    const [lotes] = await pool.execute(query, params);

    res.json({
      success: true,
      data: lotes
    });
  } catch (error) {
    logger.error('Error obteniendo lotes:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/lotes/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [lotes] = await pool.execute(
      `SELECT l.*, p.codigo as producto_codigo, p.nombre as producto_nombre
       FROM lotes l
       LEFT JOIN productos p ON l.producto_id = p.id
       WHERE l.id = ?`,
      [req.params.id]
    );

    if (lotes.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Lote no encontrado'
      });
    }

    res.json({
      success: true,
      data: lotes[0]
    });
  } catch (error) {
    logger.error('Error obteniendo lote:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/lotes
router.post('/', authenticate, authorize('admin', 'supervisor'), loteValidation, handleValidationErrors, async (req, res) => {
  try {
    const { numero_lote, producto_id, fecha_fabricacion, fecha_vencimiento, observaciones } = req.body;

    // Verificar si el lote ya existe
    const [existing] = await pool.execute(
      'SELECT id FROM lotes WHERE numero_lote = ?',
      [numero_lote]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe un lote con este número'
      });
    }

    // Verificar que el producto existe
    const [producto] = await pool.execute(
      'SELECT id FROM productos WHERE id = ?',
      [producto_id]
    );

    if (producto.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Producto no encontrado'
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO lotes (numero_lote, producto_id, fecha_fabricacion, fecha_vencimiento, observaciones) 
       VALUES (?, ?, ?, ?, ?)`,
      [numero_lote, producto_id, fecha_fabricacion || null, fecha_vencimiento || null, observaciones || null]
    );

    logger.info(`Lote ${numero_lote} creado por ${req.user.username}`);

    res.status(201).json({
      success: true,
      message: 'Lote creado exitosamente',
      data: {
        id: result.insertId,
        numero_lote,
        producto_id
      }
    });
  } catch (error) {
    logger.error('Error creando lote:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// PUT /api/lotes/:id
router.put('/:id', authenticate, authorize('admin', 'supervisor'), async (req, res) => {
  try {
    const { id } = req.params;
    const { numero_lote, producto_id, fecha_fabricacion, fecha_vencimiento, observaciones } = req.body;

    // Verificar si existe
    const [existing] = await pool.execute(
      'SELECT id FROM lotes WHERE id = ?',
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Lote no encontrado'
      });
    }

    // Verificar duplicado
    const [duplicate] = await pool.execute(
      'SELECT id FROM lotes WHERE numero_lote = ? AND id != ?',
      [numero_lote, id]
    );

    if (duplicate.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe otro lote con este número'
      });
    }

    await pool.execute(
      `UPDATE lotes SET numero_lote = ?, producto_id = ?, fecha_fabricacion = ?, 
       fecha_vencimiento = ?, observaciones = ? WHERE id = ?`,
      [numero_lote, producto_id, fecha_fabricacion, fecha_vencimiento, observaciones, id]
    );

    logger.info(`Lote ${id} actualizado por ${req.user.username}`);

    res.json({
      success: true,
      message: 'Lote actualizado exitosamente'
    });
  } catch (error) {
    logger.error('Error actualizando lote:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// DELETE /api/lotes/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar si está en uso
    const [inUse] = await pool.execute(
      'SELECT COUNT(*) as count FROM producciones WHERE lote_id = ?',
      [id]
    );

    if (inUse[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: 'No se puede eliminar, el lote tiene producciones asociadas'
      });
    }

    await pool.execute('DELETE FROM lotes WHERE id = ?', [id]);

    logger.info(`Lote ${id} eliminado por ${req.user.username}`);

    res.json({
      success: true,
      message: 'Lote eliminado exitosamente'
    });
  } catch (error) {
    logger.error('Error eliminando lote:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

module.exports = router;

