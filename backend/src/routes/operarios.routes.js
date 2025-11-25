const express = require('express');
const router = express.Router();
const { body, param } = require('express-validator');
const { pool } = require('../config/database');
const { handleValidationErrors } = require('../middleware/validation.middleware');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// Validaciones
const operarioValidation = [
  body('cedula').notEmpty().withMessage('La cédula es requerida'),
  body('nombre').notEmpty().withMessage('El nombre es requerido'),
  body('apellido').notEmpty().withMessage('El apellido es requerido')
];

// GET /api/operarios
router.get('/', authenticate, async (req, res) => {
  try {
    const { activo, search } = req.query;
    
    let query = 'SELECT * FROM operarios WHERE 1=1';
    const params = [];

    if (activo !== undefined) {
      query += ' AND activo = ?';
      params.push(activo === 'true');
    }

    if (search) {
      query += ' AND (nombre LIKE ? OR apellido LIKE ? OR cedula LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    query += ' ORDER BY nombre, apellido';

    const [operarios] = await pool.execute(query, params);

    res.json({
      success: true,
      data: operarios
    });
  } catch (error) {
    logger.error('Error obteniendo operarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// GET /api/operarios/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [operarios] = await pool.execute(
      'SELECT * FROM operarios WHERE id = ?',
      [req.params.id]
    );

    if (operarios.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Operario no encontrado'
      });
    }

    res.json({
      success: true,
      data: operarios[0]
    });
  } catch (error) {
    logger.error('Error obteniendo operario:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// POST /api/operarios
router.post('/', authenticate, authorize('admin', 'supervisor'), operarioValidation, handleValidationErrors, async (req, res) => {
  try {
    const { cedula, nombre, apellido, cargo, telefono, email } = req.body;

    // Verificar si la cédula ya existe
    const [existing] = await pool.execute(
      'SELECT id FROM operarios WHERE cedula = ?',
      [cedula]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe un operario con esta cédula'
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO operarios (cedula, nombre, apellido, cargo, telefono, email) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cedula, nombre, apellido, cargo || null, telefono || null, email || null]
    );

    logger.info(`Operario ${cedula} creado por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('operario-created', { id: result.insertId, cedula, nombre, apellido });

    res.status(201).json({
      success: true,
      message: 'Operario creado exitosamente',
      data: {
        id: result.insertId,
        cedula,
        nombre,
        apellido,
        cargo,
        telefono,
        email
      }
    });
  } catch (error) {
    logger.error('Error creando operario:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// PUT /api/operarios/:id
router.put('/:id', authenticate, authorize('admin', 'supervisor'), async (req, res) => {
  try {
    const { id } = req.params;
    const { cedula, nombre, apellido, cargo, telefono, email, activo } = req.body;

    // Verificar si existe
    const [existing] = await pool.execute(
      'SELECT id FROM operarios WHERE id = ?',
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Operario no encontrado'
      });
    }

    // Verificar si la cédula ya existe en otro operario
    const [duplicate] = await pool.execute(
      'SELECT id FROM operarios WHERE cedula = ? AND id != ?',
      [cedula, id]
    );

    if (duplicate.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe otro operario con esta cédula'
      });
    }

    await pool.execute(
      `UPDATE operarios SET cedula = ?, nombre = ?, apellido = ?, cargo = ?, 
       telefono = ?, email = ?, activo = ? WHERE id = ?`,
      [cedula, nombre, apellido, cargo, telefono, email, activo !== false, id]
    );

    logger.info(`Operario ${id} actualizado por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('operario-updated', { id, cedula, nombre, apellido });

    res.json({
      success: true,
      message: 'Operario actualizado exitosamente'
    });
  } catch (error) {
    logger.error('Error actualizando operario:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

// DELETE /api/operarios/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar si está en uso en alguna producción
    const [inUse] = await pool.execute(
      'SELECT COUNT(*) as count FROM produccion_operarios WHERE operario_id = ?',
      [id]
    );

    if (inUse[0].count > 0) {
      // Desactivar en lugar de eliminar
      await pool.execute(
        'UPDATE operarios SET activo = FALSE WHERE id = ?',
        [id]
      );

      return res.json({
        success: true,
        message: 'Operario desactivado (tiene producciones asociadas)'
      });
    }

    await pool.execute('DELETE FROM operarios WHERE id = ?', [id]);

    logger.info(`Operario ${id} eliminado por ${req.user.username}`);

    // Emitir evento WebSocket
    const io = req.app.get('io');
    io.emit('operario-deleted', { id });

    res.json({
      success: true,
      message: 'Operario eliminado exitosamente'
    });
  } catch (error) {
    logger.error('Error eliminando operario:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor'
    });
  }
});

module.exports = router;

