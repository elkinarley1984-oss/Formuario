const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// GET /api/paradas/motivos
router.get('/motivos', authenticate, async (req, res) => {
  try {
    const [motivos] = await pool.execute(
      'SELECT * FROM motivos_parada WHERE activo = TRUE ORDER BY nombre'
    );

    res.json({
      success: true,
      data: motivos
    });
  } catch (error) {
    logger.error('Error obteniendo motivos de parada:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/paradas
router.get('/', authenticate, async (req, res) => {
  try {
    const { produccion_id, fecha_inicio, fecha_fin, estado } = req.query;
    
    let query = `
      SELECT pa.*, 
             mp.nombre as motivo_nombre, mp.color as motivo_color,
             p.id as produccion_id,
             l.nombre as linea_nombre,
             pr.nombre as producto_nombre
      FROM paradas pa
      LEFT JOIN motivos_parada mp ON pa.motivo_id = mp.id
      LEFT JOIN producciones p ON pa.produccion_id = p.id
      LEFT JOIN lineas l ON p.linea_id = l.id
      LEFT JOIN productos pr ON p.producto_id = pr.id
      WHERE 1=1
    `;
    const params = [];

    if (produccion_id) {
      query += ' AND pa.produccion_id = ?';
      params.push(produccion_id);
    }

    if (fecha_inicio) {
      query += ' AND DATE(pa.fecha_inicio) >= ?';
      params.push(fecha_inicio);
    }

    if (fecha_fin) {
      query += ' AND DATE(pa.fecha_inicio) <= ?';
      params.push(fecha_fin);
    }

    if (estado) {
      query += ' AND pa.estado = ?';
      params.push(estado);
    }

    query += ' ORDER BY pa.fecha_inicio DESC';

    const [paradas] = await pool.execute(query, params);

    res.json({
      success: true,
      data: paradas
    });
  } catch (error) {
    logger.error('Error obteniendo paradas:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/paradas/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [paradas] = await pool.execute(
      `SELECT pa.*, mp.nombre as motivo_nombre
       FROM paradas pa
       LEFT JOIN motivos_parada mp ON pa.motivo_id = mp.id
       WHERE pa.id = ?`,
      [req.params.id]
    );

    if (paradas.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Parada no encontrada'
      });
    }

    res.json({
      success: true,
      data: paradas[0]
    });
  } catch (error) {
    logger.error('Error obteniendo parada:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/paradas
router.post('/', authenticate, async (req, res) => {
  try {
    const { produccion_id, motivo_id, observaciones } = req.body;

    // Verificar que la producción existe y está activa
    const [produccion] = await pool.execute(
      'SELECT * FROM producciones WHERE id = ? AND estado = "en_progreso"',
      [produccion_id]
    );

    if (produccion.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No hay producción activa para registrar parada'
      });
    }

    // Verificar que no hay parada activa
    const [paradaActiva] = await pool.execute(
      "SELECT id FROM paradas WHERE produccion_id = ? AND estado = 'en_curso'",
      [produccion_id]
    );

    if (paradaActiva.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe una parada activa'
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO paradas (produccion_id, motivo_id, fecha_inicio, observaciones, usuario_id) 
       VALUES (?, ?, NOW(), ?, ?)`,
      [produccion_id, motivo_id, observaciones || null, req.user.id]
    );

    // Actualizar estado de producción
    await pool.execute(
      "UPDATE producciones SET estado = 'pausada' WHERE id = ?",
      [produccion_id]
    );

    logger.info(`Parada creada para producción ${produccion_id} por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.to(`linea-${produccion[0].linea_id}`).emit('parada-created', { 
      id: result.insertId, 
      produccion_id,
      motivo_id 
    });

    res.status(201).json({
      success: true,
      message: 'Parada registrada exitosamente',
      data: { id: result.insertId }
    });
  } catch (error) {
    logger.error('Error creando parada:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// PUT /api/paradas/:id/cerrar
router.put('/:id/cerrar', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { observaciones } = req.body;

    const [parada] = await pool.execute(
      `SELECT pa.*, p.linea_id FROM paradas pa
       LEFT JOIN producciones p ON pa.produccion_id = p.id
       WHERE pa.id = ?`,
      [id]
    );

    if (parada.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Parada no encontrada'
      });
    }

    if (parada[0].estado === 'cerrada') {
      return res.status(400).json({
        success: false,
        message: 'La parada ya está cerrada'
      });
    }

    // Calcular duración
    const duracion = Math.round((new Date() - new Date(parada[0].fecha_inicio)) / 60000);

    await pool.execute(
      `UPDATE paradas SET fecha_fin = NOW(), duracion_minutos = ?, estado = 'cerrada',
       observaciones = CONCAT(IFNULL(observaciones, ''), ' ', ?)
       WHERE id = ?`,
      [duracion, observaciones || '', id]
    );

    // Actualizar estado de producción
    await pool.execute(
      "UPDATE producciones SET estado = 'en_progreso' WHERE id = ?",
      [parada[0].produccion_id]
    );

    logger.info(`Parada ${id} cerrada por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.to(`linea-${parada[0].linea_id}`).emit('parada-closed', { 
      id, 
      produccion_id: parada[0].produccion_id,
      duracion_minutos: duracion 
    });

    res.json({
      success: true,
      message: 'Parada cerrada exitosamente',
      data: { duracion_minutos: duracion }
    });
  } catch (error) {
    logger.error('Error cerrando parada:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// PUT /api/paradas/:id
router.put('/:id', authenticate, authorize('admin', 'supervisor'), async (req, res) => {
  try {
    const { id } = req.params;
    const { motivo_id, observaciones } = req.body;

    await pool.execute(
      'UPDATE paradas SET motivo_id = ?, observaciones = ? WHERE id = ?',
      [motivo_id, observaciones, id]
    );

    logger.info(`Parada ${id} actualizada por ${req.user.username}`);

    res.json({
      success: true,
      message: 'Parada actualizada exitosamente'
    });
  } catch (error) {
    logger.error('Error actualizando parada:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/paradas/resumen/por-motivo
router.get('/resumen/por-motivo', authenticate, async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin, linea_id } = req.query;

    let query = `
      SELECT mp.nombre as motivo, mp.color,
             COUNT(*) as cantidad,
             SUM(pa.duracion_minutos) as duracion_total
      FROM paradas pa
      LEFT JOIN motivos_parada mp ON pa.motivo_id = mp.id
      LEFT JOIN producciones p ON pa.produccion_id = p.id
      WHERE pa.estado = 'cerrada'
    `;
    const params = [];

    if (fecha_inicio) {
      query += ' AND DATE(pa.fecha_inicio) >= ?';
      params.push(fecha_inicio);
    }

    if (fecha_fin) {
      query += ' AND DATE(pa.fecha_inicio) <= ?';
      params.push(fecha_fin);
    }

    if (linea_id) {
      query += ' AND p.linea_id = ?';
      params.push(linea_id);
    }

    query += ' GROUP BY mp.id, mp.nombre, mp.color ORDER BY duracion_total DESC';

    const [resumen] = await pool.execute(query, params);

    res.json({
      success: true,
      data: resumen
    });
  } catch (error) {
    logger.error('Error obteniendo resumen de paradas:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

module.exports = router;

