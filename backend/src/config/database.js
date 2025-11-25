const mysql = require('mysql2/promise');
const logger = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');

// Pool de conexiones
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'produccion_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

// Probar conexión
const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    logger.info('✅ Conexión a MySQL establecida correctamente');
    connection.release();
    return true;
  } catch (error) {
    logger.error('❌ Error conectando a MySQL:', error.message);
    throw error;
  }
};

// Inicializar base de datos
const initializeDatabase = async () => {
  try {
    const sqlPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
    const sql = await fs.readFile(sqlPath, 'utf8');
    
    // Dividir por sentencias y ejecutar
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);
    
    for (const statement of statements) {
      await pool.execute(statement);
    }
    
    logger.info('✅ Base de datos inicializada correctamente');
  } catch (error) {
    if (error.code === 'ENOENT') {
      logger.warn('⚠️ Archivo schema.sql no encontrado. Ejecute el script SQL manualmente.');
    } else {
      logger.error('Error inicializando base de datos:', error.message);
    }
  }
};

module.exports = {
  pool,
  testConnection,
  initializeDatabase
};

