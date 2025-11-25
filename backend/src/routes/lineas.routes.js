const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { pool } = require('../config/database');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// Validaciones
const lineaValidation = [
  body('nombre').notEmpty().withMessage('El nombre es requerido')
];

// GET /api/lineas
router.get('/', authenticate, async (req, res) => {
  try {
    const { estado } = req.query;
    
    let query = 'SELECT * FROM lineas WHERE 1=1';
    const params = [];

    if (estado) {
      query += ' AND estado = ?';
      params.push(estado);
    }

    query += ' ORDER BY nombre';

    const [lineas] = await pool.execute(query, params);

    res.json({
      success: true,
      data: lineas
    });
  } catch (error) {
    logger.error('Error obteniendo líneas:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/lineas/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [lineas] = await pool.execute(
      'SELECT * FROM lineas WHERE id = ?',
      [req.params.id]
    );

    if (lineas.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Línea no encontrada'
      });
    }

    res.json({
      success: true,
      data: lineas[0]
    });
  } catch (error) {
    logger.error('Error obteniendo línea:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/lineas/:id/estado-actual
router.get('/:id/estado-actual', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    // Obtener la línea
    const [lineas] = await pool.execute(
      'SELECT * FROM lineas WHERE id = ?',
      [id]
    );

    if (lineas.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Línea no encontrada'
      });
    }

    // Obtener producción activa
    const [producciones] = await pool.execute(
      `SELECT p.*, 
              pr.codigo as producto_codigo, pr.nombre as producto_nombre,
              l.numero_lote
       FROM producciones p
       LEFT JOIN productos pr ON p.producto_id = pr.id
       LEFT JOIN lotes l ON p.lote_id = l.id
       WHERE p.linea_id = ? AND p.estado IN ('en_progreso', 'pausada')
       ORDER BY p.created_at DESC LIMIT 1`,
      [id]
    );

    let produccionActiva = null;
    let operarios = [];
    let paradaActiva = null;

    if (producciones.length > 0) {
      produccionActiva = producciones[0];

      // Obtener operarios asignados
      const [ops] = await pool.execute(
        `SELECT o.* FROM operarios o
         INNER JOIN produccion_operarios po ON o.id = po.operario_id
         WHERE po.produccion_id = ?
         ORDER BY po.posicion`,
        [produccionActiva.id]
      );
      operarios = ops;

      // Obtener parada activa si existe
      const [paradas] = await pool.execute(
        `SELECT pa.*, mp.nombre as motivo_nombre
         FROM paradas pa
         LEFT JOIN motivos_parada mp ON pa.motivo_id = mp.id
         WHERE pa.produccion_id = ? AND pa.estado = 'en_curso'
         ORDER BY pa.fecha_inicio DESC LIMIT 1`,
        [produccionActiva.id]
      );

      if (paradas.length > 0) {
        paradaActiva = paradas[0];
      }
    }

    res.json({
      success: true,
      data: {
        linea: lineas[0],
        produccionActiva,
        operarios,
        paradaActiva
      }
    });
  } catch (error) {
    logger.error('Error obteniendo estado de línea:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/lineas
router.post('/', authenticate, authorize('admin'), lineaValidation, handleValidationErrors, async (req, res) => {
  try {
    const { nombre, descripcion, capacidad_hora } = req.body;

    const [result] = await pool.execute(
      `INSERT INTO lineas (nombre, descripcion, capacidad_hora) VALUES (?, ?, ?)`,
      [nombre, descripcion || null, capacidad_hora || 0]
    );

    logger.info(`Línea ${nombre} creada por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('linea-created', { id: result.insertId, nombre });

    res.status(201).json({
      success: true,
      message: 'Línea creada exitosamente',
      data: {
        id: result.insertId,
        nombre,
        descripcion,
        capacidad_hora
      }
    });
  } catch (error) {
    logger.error('Error creando línea:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// PUT /api/lineas/:id
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, capacidad_hora, estado } = req.body;

    await pool.execute(
      `UPDATE lineas SET nombre = ?, descripcion = ?, capacidad_hora = ?, estado = ? WHERE id = ?`,
      [nombre, descripcion, capacidad_hora, estado, id]
    );

    logger.info(`Línea ${id} actualizada por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('linea-updated', { id, nombre, estado });

    res.json({
      success: true,
      message: 'Línea actualizada exitosamente'
    });
  } catch (error) {
    logger.error('Error actualizando línea:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// DELETE /api/lineas/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar si tiene producciones
    const [inUse] = await pool.execute(
      'SELECT COUNT(*) as count FROM producciones WHERE linea_id = ?',
      [id]
    );

    if (inUse[0].count > 0) {
      await pool.execute(
        "UPDATE lineas SET estado = 'inactiva' WHERE id = ?",
        [id]
      );

      return res.json({
        success: true,
        message: 'Línea desactivada (tiene producciones asociadas)'
      });
    }

    await pool.execute('DELETE FROM lineas WHERE id = ?', [id]);

    logger.info(`Línea ${id} eliminada por ${req.user.username}`);

    res.json({
      success: true,
      message: 'Línea eliminada exitosamente'
    });
  } catch (error) {
    logger.error('Error eliminando línea:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

module.exports = router;

