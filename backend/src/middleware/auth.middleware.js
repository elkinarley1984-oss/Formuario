const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const logger = require('../utils/logger');

// Middleware de autenticación
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Token de autenticación no proporcionado'
      });
    }

    const token = authHeader.split(' ')[1];
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Verificar que el usuario existe y está activo
      const [users] = await pool.execute(
        'SELECT id, username, email, nombre, apellido, rol, linea_asignada, activo FROM usuarios WHERE id = ?',
        [decoded.userId]
      );

      if (users.length === 0) {
        return res.status(401).json({
          success: false,
          message: 'Usuario no encontrado'
        });
      }

      if (!users[0].activo) {
        return res.status(401).json({
          success: false,
          message: 'Usuario desactivado'
        });
      }

      req.user = users[0];
      next();
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Token expirado'
        });
      }
      throw jwtError;
    }
  } catch (error) {
    logger.error('Error en autenticación:', error);
    return res.status(401).json({
      success: false,
      message: 'Token inválido'
    });
  }
};

// Middleware de autorización por roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'No autenticado'
      });
    }

    if (!roles.includes(req.user.rol)) {
      logger.warn(`Acceso denegado para usuario ${req.user.username} con rol ${req.user.rol}`);
      return res.status(403).json({
        success: false,
        message: 'No tiene permisos para realizar esta acción'
      });
    }

    next();
  };
};

// Middleware para verificar acceso a línea específica (para operarios)
const authorizeLinea = async (req, res, next) => {
  try {
    if (req.user.rol === 'admin' || req.user.rol === 'supervisor') {
      return next();
    }

    const lineaId = req.params.lineaId || req.body.linea_id;
    
    if (req.user.linea_asignada && lineaId && req.user.linea_asignada !== parseInt(lineaId)) {
      return res.status(403).json({
        success: false,
        message: 'No tiene acceso a esta línea de producción'
      });
    }

    next();
  } catch (error) {
    logger.error('Error en autorización de línea:', error);
    return res.status(500).json({
      success: false,
      message: 'Error verificando permisos'
    });
  }
};

module.exports = {
  authenticate,
  authorize,
  authorizeLinea
};

