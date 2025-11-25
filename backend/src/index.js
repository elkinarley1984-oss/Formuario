require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const logger = require('./utils/logger');

// Importar rutas
const authRoutes = require('./routes/auth.routes');
const operariosRoutes = require('./routes/operarios.routes');
const productosRoutes = require('./routes/productos.routes');
const lineasRoutes = require('./routes/lineas.routes');
const lotesRoutes = require('./routes/lotes.routes');
const produccionRoutes = require('./routes/produccion.routes');
const paradasRoutes = require('./routes/paradas.routes');
const importRoutes = require('./routes/import.routes');
const exportRoutes = require('./routes/export.routes');

// Importar configuración de base de datos
const { testConnection, initializeDatabase } = require('./config/database');

const app = express();
const server = http.createServer(app);

// Configurar Socket.IO
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Hacer io accesible en las rutas
app.set('io', io);

// Logging de requests
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Rutas API
app.use('/api/auth', authRoutes);
app.use('/api/operarios', operariosRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/lineas', lineasRoutes);
app.use('/api/lotes', lotesRoutes);
app.use('/api/produccion', produccionRoutes);
app.use('/api/paradas', paradasRoutes);
app.use('/api/import', importRoutes);
app.use('/api/export', exportRoutes);

// Ruta de salud
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Manejo de errores global
app.use((err, req, res, next) => {
  logger.error(`Error: ${err.message}`, { stack: err.stack });
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Error interno del servidor',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Configurar Socket.IO
io.on('connection', (socket) => {
  logger.info(`Cliente conectado: ${socket.id}`);

  socket.on('join-linea', (lineaId) => {
    socket.join(`linea-${lineaId}`);
    logger.info(`Socket ${socket.id} se unió a linea-${lineaId}`);
  });

  socket.on('leave-linea', (lineaId) => {
    socket.leave(`linea-${lineaId}`);
    logger.info(`Socket ${socket.id} dejó linea-${lineaId}`);
  });

  socket.on('disconnect', () => {
    logger.info(`Cliente desconectado: ${socket.id}`);
  });
});

// Iniciar servidor
const PORT = process.env.PORT || 3001;

const startServer = async () => {
  try {
    // Probar conexión a la base de datos
    await testConnection();
    
    // Inicializar base de datos (crear tablas si no existen)
    await initializeDatabase();
    
    server.listen(PORT, () => {
      logger.info(`🚀 Servidor corriendo en puerto ${PORT}`);
      logger.info(`📡 WebSocket listo para conexiones`);
    });
  } catch (error) {
    logger.error('Error al iniciar el servidor:', error);
    process.exit(1);
  }
};

startServer();

module.exports = { app, io };

