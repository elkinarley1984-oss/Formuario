const express = require('express');
const router = express.Router();
const XLSX = require('xlsx');
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// GET /api/export/produccion
router.get('/produccion', authenticate, authorize('admin', 'supervisor'), async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin, linea_id } = req.query;

    let query = `
      SELECT 
        p.id,
        l.nombre as linea,
        lo.numero_lote as lote,
        pr.codigo as producto_codigo,
        pr.nombre as producto,
        pr.presentacion,
        pr.marca,
        p.cantidad_programada,
        p.cantidad_producida,
        p.cantidad_defectuosa,
        p.fecha_inicio,
        p.fecha_fin,
        p.estado,
        CONCAT(u.nombre, ' ', u.apellido) as registrado_por,
        p.observaciones
      FROM producciones p
      LEFT JOIN lineas l ON p.linea_id = l.id
      LEFT JOIN lotes lo ON p.lote_id = lo.id
      LEFT JOIN productos pr ON p.producto_id = pr.id
      LEFT JOIN usuarios u ON p.usuario_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (fecha_inicio) {
      query += ' AND DATE(p.fecha_inicio) >= ?';
      params.push(fecha_inicio);
    }

    if (fecha_fin) {
      query += ' AND DATE(p.fecha_inicio) <= ?';
      params.push(fecha_fin);
    }

    if (linea_id) {
      query += ' AND p.linea_id = ?';
      params.push(linea_id);
    }

    query += ' ORDER BY p.fecha_inicio DESC';

    const [producciones] = await pool.execute(query, params);

    // Obtener operarios para cada producción
    for (let prod of producciones) {
      const [operarios] = await pool.execute(
        `SELECT CONCAT(o.nombre, ' ', o.apellido) as operario
         FROM operarios o
         INNER JOIN produccion_operarios po ON o.id = po.operario_id
         WHERE po.produccion_id = ?
         ORDER BY po.posicion`,
        [prod.id]
      );
      prod.operarios = operarios.map(o => o.operario).join(', ');
    }

    // Crear libro Excel
    const wb = XLSX.utils.book_new();
    
    // Hoja de Producción
    const wsData = producciones.map(p => ({
      'ID': p.id,
      'Línea': p.linea,
      'Lote': p.lote,
      'Código Producto': p.producto_codigo,
      'Producto': p.producto,
      'Presentación': p.presentacion,
      'Marca': p.marca,
      'Cantidad Programada': p.cantidad_programada,
      'Cantidad Producida': p.cantidad_producida,
      'Cantidad Defectuosa': p.cantidad_defectuosa,
      'Fecha Inicio': p.fecha_inicio ? new Date(p.fecha_inicio).toLocaleString('es-CO') : '',
      'Fecha Fin': p.fecha_fin ? new Date(p.fecha_fin).toLocaleString('es-CO') : '',
      'Estado': p.estado,
      'Operarios': p.operarios,
      'Registrado Por': p.registrado_por,
      'Observaciones': p.observaciones
    }));

    const ws = XLSX.utils.json_to_sheet(wsData);
    
    // Ajustar ancho de columnas
    const colWidths = [
      { wch: 6 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 30 },
      { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
      { wch: 20 }, { wch: 20 }, { wch: 12 }, { wch: 40 }, { wch: 20 }, { wch: 30 }
    ];
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, 'Producción');

    // Obtener paradas
    let paradasQuery = `
      SELECT 
        pa.id,
        l.nombre as linea,
        lo.numero_lote as lote,
        pr.nombre as producto,
        mp.nombre as motivo,
        pa.fecha_inicio,
        pa.fecha_fin,
        pa.duracion_minutos,
        pa.estado,
        pa.observaciones
      FROM paradas pa
      LEFT JOIN producciones p ON pa.produccion_id = p.id
      LEFT JOIN lineas l ON p.linea_id = l.id
      LEFT JOIN lotes lo ON p.lote_id = lo.id
      LEFT JOIN productos pr ON p.producto_id = pr.id
      LEFT JOIN motivos_parada mp ON pa.motivo_id = mp.id
      WHERE 1=1
    `;
    const paradasParams = [];

    if (fecha_inicio) {
      paradasQuery += ' AND DATE(pa.fecha_inicio) >= ?';
      paradasParams.push(fecha_inicio);
    }

    if (fecha_fin) {
      paradasQuery += ' AND DATE(pa.fecha_inicio) <= ?';
      paradasParams.push(fecha_fin);
    }

    if (linea_id) {
      paradasQuery += ' AND p.linea_id = ?';
      paradasParams.push(linea_id);
    }

    paradasQuery += ' ORDER BY pa.fecha_inicio DESC';

    const [paradas] = await pool.execute(paradasQuery, paradasParams);

    // Hoja de Paradas
    const wsParadasData = paradas.map(pa => ({
      'ID': pa.id,
      'Línea': pa.linea,
      'Lote': pa.lote,
      'Producto': pa.producto,
      'Motivo': pa.motivo,
      'Fecha Inicio': pa.fecha_inicio ? new Date(pa.fecha_inicio).toLocaleString('es-CO') : '',
      'Fecha Fin': pa.fecha_fin ? new Date(pa.fecha_fin).toLocaleString('es-CO') : '',
      'Duración (min)': pa.duracion_minutos,
      'Estado': pa.estado,
      'Observaciones': pa.observaciones
    }));

    const wsParadas = XLSX.utils.json_to_sheet(wsParadasData);
    wsParadas['!cols'] = [
      { wch: 6 }, { wch: 15 }, { wch: 15 }, { wch: 30 }, { wch: 20 },
      { wch: 20 }, { wch: 20 }, { wch: 12 }, { wch: 10 }, { wch: 30 }
    ];
    XLSX.utils.book_append_sheet(wb, wsParadas, 'Paradas');

    // Generar buffer
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Nombre del archivo
    const fechaArchivo = new Date().toISOString().split('T')[0];
    const filename = `produccion_${fechaArchivo}.xlsx`;

    logger.info(`Exportación de producción generada por ${req.user.username}`);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    res.send(buffer);
  } catch (error) {
    logger.error('Error exportando producción:', error);
    res.status(500).json({
      success: false,
      message: 'Error generando archivo Excel'
    });
  }
});

// GET /api/export/operarios
router.get('/operarios', authenticate, authorize('admin', 'supervisor'), async (req, res) => {
  try {
    const [operarios] = await pool.execute(
      'SELECT cedula, nombre, apellido, cargo, telefono, email, activo, created_at FROM operarios ORDER BY nombre'
    );

    const wb = XLSX.utils.book_new();
    
    const wsData = operarios.map(o => ({
      'Cédula': o.cedula,
      'Nombre': o.nombre,
      'Apellido': o.apellido,
      'Cargo': o.cargo,
      'Teléfono': o.telefono,
      'Email': o.email,
      'Activo': o.activo ? 'Sí' : 'No',
      'Fecha Registro': new Date(o.created_at).toLocaleDateString('es-CO')
    }));

    const ws = XLSX.utils.json_to_sheet(wsData);
    ws['!cols'] = [
      { wch: 15 }, { wch: 20 }, { wch: 20 }, { wch: 20 },
      { wch: 15 }, { wch: 25 }, { wch: 8 }, { wch: 15 }
    ];
    
    XLSX.utils.book_append_sheet(wb, ws, 'Operarios');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = `operarios_${new Date().toISOString().split('T')[0]}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    res.send(buffer);
  } catch (error) {
    logger.error('Error exportando operarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error generando archivo Excel'
    });
  }
});

// GET /api/export/productos
router.get('/productos', authenticate, authorize('admin', 'supervisor'), async (req, res) => {
  try {
    const [productos] = await pool.execute(
      'SELECT codigo, nombre, presentacion, marca, descripcion, unidad_medida, activo, created_at FROM productos ORDER BY nombre'
    );

    const wb = XLSX.utils.book_new();
    
    const wsData = productos.map(p => ({
      'Código': p.codigo,
      'Nombre': p.nombre,
      'Presentación': p.presentacion,
      'Marca': p.marca,
      'Descripción': p.descripcion,
      'Unidad Medida': p.unidad_medida,
      'Activo': p.activo ? 'Sí' : 'No',
      'Fecha Registro': new Date(p.created_at).toLocaleDateString('es-CO')
    }));

    const ws = XLSX.utils.json_to_sheet(wsData);
    ws['!cols'] = [
      { wch: 15 }, { wch: 30 }, { wch: 15 }, { wch: 15 },
      { wch: 30 }, { wch: 12 }, { wch: 8 }, { wch: 15 }
    ];
    
    XLSX.utils.book_append_sheet(wb, ws, 'Productos');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = `productos_${new Date().toISOString().split('T')[0]}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    res.send(buffer);
  } catch (error) {
    logger.error('Error exportando productos:', error);
    res.status(500).json({
      success: false,
      message: 'Error generando archivo Excel'
    });
  }
});

module.exports = router;

