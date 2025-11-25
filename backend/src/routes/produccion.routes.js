const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { pool } = require('../config/database');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const { authenticate, authorize, authorizeLinea } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// Validaciones
const produccionValidation = [
  body('linea_id').isInt().withMessage('La línea es requerida'),
  body('lote_id').isInt().withMessage('El lote es requerido'),
  body('producto_id').isInt().withMessage('El producto es requerido'),
  body('cantidad_programada').isInt({ min: 1 }).withMessage('La cantidad programada debe ser mayor a 0')
];

// GET /api/produccion
router.get('/', authenticate, async (req, res) => {
  try {
    const { linea_id, estado, fecha_inicio, fecha_fin } = req.query;
    
    let query = `
      SELECT p.*, 
             l.nombre as linea_nombre,
             pr.codigo as producto_codigo, pr.nombre as producto_nombre,
             lo.numero_lote,
             u.nombre as usuario_nombre, u.apellido as usuario_apellido
      FROM producciones p
      LEFT JOIN lineas l ON p.linea_id = l.id
      LEFT JOIN productos pr ON p.producto_id = pr.id
      LEFT JOIN lotes lo ON p.lote_id = lo.id
      LEFT JOIN usuarios u ON p.usuario_id = u.id
      WHERE 1=1
    `;
    const params = [];

    // Filtrar por línea asignada si es operario
    if (req.user.rol === 'operario' && req.user.linea_asignada) {
      query += ' AND p.linea_id = ?';
      params.push(req.user.linea_asignada);
    } else if (linea_id) {
      query += ' AND p.linea_id = ?';
      params.push(linea_id);
    }

    if (estado) {
      query += ' AND p.estado = ?';
      params.push(estado);
    }

    if (fecha_inicio) {
      query += ' AND DATE(p.fecha_inicio) >= ?';
      params.push(fecha_inicio);
    }

    if (fecha_fin) {
      query += ' AND DATE(p.fecha_inicio) <= ?';
      params.push(fecha_fin);
    }

    query += ' ORDER BY p.created_at DESC';

    const [producciones] = await pool.execute(query, params);

    // Obtener operarios para cada producción
    for (let prod of producciones) {
      const [operarios] = await pool.execute(
        `SELECT o.id, o.cedula, o.nombre, o.apellido, po.posicion
         FROM operarios o
         INNER JOIN produccion_operarios po ON o.id = po.operario_id
         WHERE po.produccion_id = ?
         ORDER BY po.posicion`,
        [prod.id]
      );
      prod.operarios = operarios;
    }

    res.json({
      success: true,
      data: producciones
    });
  } catch (error) {
    logger.error('Error obteniendo producciones:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/produccion/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [producciones] = await pool.execute(
      `SELECT p.*, 
              l.nombre as linea_nombre,
              pr.codigo as producto_codigo, pr.nombre as producto_nombre, pr.presentacion, pr.marca,
              lo.numero_lote,
              u.nombre as usuario_nombre, u.apellido as usuario_apellido
       FROM producciones p
       LEFT JOIN lineas l ON p.linea_id = l.id
       LEFT JOIN productos pr ON p.producto_id = pr.id
       LEFT JOIN lotes lo ON p.lote_id = lo.id
       LEFT JOIN usuarios u ON p.usuario_id = u.id
       WHERE p.id = ?`,
      [req.params.id]
    );

    if (producciones.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producción no encontrada'
      });
    }

    const produccion = producciones[0];

    // Obtener operarios
    const [operarios] = await pool.execute(
      `SELECT o.*, po.posicion
       FROM operarios o
       INNER JOIN produccion_operarios po ON o.id = po.operario_id
       WHERE po.produccion_id = ?
       ORDER BY po.posicion`,
      [produccion.id]
    );
    produccion.operarios = operarios;

    // Obtener paradas
    const [paradas] = await pool.execute(
      `SELECT pa.*, mp.nombre as motivo_nombre
       FROM paradas pa
       LEFT JOIN motivos_parada mp ON pa.motivo_id = mp.id
       WHERE pa.produccion_id = ?
       ORDER BY pa.fecha_inicio DESC`,
      [produccion.id]
    );
    produccion.paradas = paradas;

    res.json({
      success: true,
      data: produccion
    });
  } catch (error) {
    logger.error('Error obteniendo producción:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/produccion
router.post('/', authenticate, produccionValidation, handleValidationErrors, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    const { linea_id, lote_id, producto_id, cantidad_programada, operarios, observaciones } = req.body;

    // Verificar que no hay producción activa en la línea
    const [activa] = await connection.execute(
      "SELECT id FROM producciones WHERE linea_id = ? AND estado IN ('en_progreso', 'pausada')",
      [linea_id]
    );

    if (activa.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Ya existe una producción activa en esta línea'
      });
    }

    // Crear producción
    const [result] = await connection.execute(
      `INSERT INTO producciones (linea_id, lote_id, producto_id, cantidad_programada, observaciones, usuario_id, estado) 
       VALUES (?, ?, ?, ?, ?, ?, 'pendiente')`,
      [linea_id, lote_id, producto_id, cantidad_programada, observaciones || null, req.user.id]
    );

    const produccionId = result.insertId;

    // Asignar operarios (máximo 4)
    if (operarios && operarios.length > 0) {
      const operariosLimitados = operarios.slice(0, 4);
      for (let i = 0; i < operariosLimitados.length; i++) {
        await connection.execute(
          'INSERT INTO produccion_operarios (produccion_id, operario_id, posicion) VALUES (?, ?, ?)',
          [produccionId, operariosLimitados[i], i + 1]
        );
      }
    }

    await connection.commit();

    logger.info(`Producción ${produccionId} creada por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.to(`linea-${linea_id}`).emit('produccion-created', { id: produccionId, linea_id });
    io.emit('produccion-update', { linea_id });

    res.status(201).json({
      success: true,
      message: 'Producción creada exitosamente',
      data: { id: produccionId }
    });
  } catch (error) {
    await connection.rollback();
    logger.error('Error creando producción:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  } finally {
    connection.release();
  }
});

// POST /api/produccion/:id/iniciar
router.post('/:id/iniciar', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const [produccion] = await pool.execute(
      'SELECT * FROM producciones WHERE id = ?',
      [id]
    );

    if (produccion.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producción no encontrada'
      });
    }

    if (produccion[0].estado !== 'pendiente') {
      return res.status(400).json({
        success: false,
        message: 'Solo se pueden iniciar producciones pendientes'
      });
    }

    await pool.execute(
      "UPDATE producciones SET estado = 'en_progreso', fecha_inicio = NOW() WHERE id = ?",
      [id]
    );

    logger.info(`Producción ${id} iniciada por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.to(`linea-${produccion[0].linea_id}`).emit('produccion-started', { id });
    io.emit('produccion-update', { linea_id: produccion[0].linea_id });

    res.json({
      success: true,
      message: 'Producción iniciada exitosamente'
    });
  } catch (error) {
    logger.error('Error iniciando producción:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/produccion/:id/pausar
router.post('/:id/pausar', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { motivo_id, observaciones } = req.body;

    const [produccion] = await pool.execute(
      'SELECT * FROM producciones WHERE id = ?',
      [id]
    );

    if (produccion.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producción no encontrada'
      });
    }

    if (produccion[0].estado !== 'en_progreso') {
      return res.status(400).json({
        success: false,
        message: 'Solo se pueden pausar producciones en progreso'
      });
    }

    // Crear registro de parada
    await pool.execute(
      `INSERT INTO paradas (produccion_id, motivo_id, fecha_inicio, observaciones, usuario_id) 
       VALUES (?, ?, NOW(), ?, ?)`,
      [id, motivo_id, observaciones || null, req.user.id]
    );

    // Actualizar estado de producción
    await pool.execute(
      "UPDATE producciones SET estado = 'pausada' WHERE id = ?",
      [id]
    );

    logger.info(`Producción ${id} pausada por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.to(`linea-${produccion[0].linea_id}`).emit('produccion-paused', { id, motivo_id });
    io.emit('produccion-update', { linea_id: produccion[0].linea_id });

    res.json({
      success: true,
      message: 'Producción pausada exitosamente'
    });
  } catch (error) {
    logger.error('Error pausando producción:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/produccion/:id/reanudar
router.post('/:id/reanudar', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const [produccion] = await pool.execute(
      'SELECT * FROM producciones WHERE id = ?',
      [id]
    );

    if (produccion.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producción no encontrada'
      });
    }

    if (produccion[0].estado !== 'pausada') {
      return res.status(400).json({
        success: false,
        message: 'Solo se pueden reanudar producciones pausadas'
      });
    }

    // Cerrar parada activa
    const [parada] = await pool.execute(
      "SELECT id, fecha_inicio FROM paradas WHERE produccion_id = ? AND estado = 'en_curso' ORDER BY fecha_inicio DESC LIMIT 1",
      [id]
    );

    if (parada.length > 0) {
      const duracion = Math.round((new Date() - new Date(parada[0].fecha_inicio)) / 60000);
      await pool.execute(
        "UPDATE paradas SET fecha_fin = NOW(), duracion_minutos = ?, estado = 'cerrada' WHERE id = ?",
        [duracion, parada[0].id]
      );
    }

    // Actualizar estado de producción
    await pool.execute(
      "UPDATE producciones SET estado = 'en_progreso' WHERE id = ?",
      [id]
    );

    logger.info(`Producción ${id} reanudada por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.to(`linea-${produccion[0].linea_id}`).emit('produccion-resumed', { id });
    io.emit('produccion-update', { linea_id: produccion[0].linea_id });

    res.json({
      success: true,
      message: 'Producción reanudada exitosamente'
    });
  } catch (error) {
    logger.error('Error reanudando producción:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/produccion/:id/finalizar
router.post('/:id/finalizar', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { cantidad_producida, cantidad_defectuosa, observaciones } = req.body;

    const [produccion] = await pool.execute(
      'SELECT * FROM producciones WHERE id = ?',
      [id]
    );

    if (produccion.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producción no encontrada'
      });
    }

    if (!['en_progreso', 'pausada'].includes(produccion[0].estado)) {
      return res.status(400).json({
        success: false,
        message: 'Solo se pueden finalizar producciones en progreso o pausadas'
      });
    }

    // Cerrar cualquier parada activa
    await pool.execute(
      `UPDATE paradas SET fecha_fin = NOW(), estado = 'cerrada',
       duracion_minutos = TIMESTAMPDIFF(MINUTE, fecha_inicio, NOW())
       WHERE produccion_id = ? AND estado = 'en_curso'`,
      [id]
    );

    // Actualizar producción
    await pool.execute(
      `UPDATE producciones SET estado = 'completada', fecha_fin = NOW(),
       cantidad_producida = ?, cantidad_defectuosa = ?, observaciones = CONCAT(IFNULL(observaciones, ''), ' ', ?)
       WHERE id = ?`,
      [cantidad_producida || 0, cantidad_defectuosa || 0, observaciones || '', id]
    );

    logger.info(`Producción ${id} finalizada por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.to(`linea-${produccion[0].linea_id}`).emit('produccion-finished', { id, cantidad_producida });
    io.emit('produccion-update', { linea_id: produccion[0].linea_id });

    res.json({
      success: true,
      message: 'Producción finalizada exitosamente'
    });
  } catch (error) {
    logger.error('Error finalizando producción:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// PUT /api/produccion/:id/cantidad
router.put('/:id/cantidad', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { cantidad_producida, cantidad_defectuosa } = req.body;

    await pool.execute(
      'UPDATE producciones SET cantidad_producida = ?, cantidad_defectuosa = ? WHERE id = ?',
      [cantidad_producida || 0, cantidad_defectuosa || 0, id]
    );

    // Obtener linea_id para WebSocket
    const [produccion] = await pool.execute(
      'SELECT linea_id FROM producciones WHERE id = ?',
      [id]
    );

    // Emitir evento WebSocket
    const io = req.app.get('io');
    if (produccion.length > 0) {
      io.to(`linea-${produccion[0].linea_id}`).emit('cantidad-updated', { id, cantidad_producida });
    }

    res.json({
      success: true,
      message: 'Cantidad actualizada'
    });
  } catch (error) {
    logger.error('Error actualizando cantidad:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// DELETE /api/produccion/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    const [produccion] = await pool.execute(
      'SELECT estado FROM producciones WHERE id = ?',
      [id]
    );

    if (produccion.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producción no encontrada'
      });
    }

    if (['en_progreso', 'pausada'].includes(produccion[0].estado)) {
      return res.status(400).json({
        success: false,
        message: 'No se puede eliminar una producción activa'
      });
    }

    await pool.execute('DELETE FROM producciones WHERE id = ?', [id]);

    logger.info(`Producción ${id} eliminada por ${req.user.username}`);

    res.json({
      success: true,
      message: 'Producción eliminada exitosamente'
    });
  } catch (error) {
    logger.error('Error eliminando producción:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

module.exports = router;

