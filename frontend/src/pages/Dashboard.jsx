import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CubeIcon,
  UserGroupIcon,
  BeakerIcon,
  PlayIcon,
  PauseIcon,
  CheckCircleIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import api from '../services/api';
import socketService from '../services/socket';
import LoadingSpinner from '../components/LoadingSpinner';

const Dashboard = () => {
  const [stats, setStats] = useState({
    lineas: [],
    produccionesActivas: 0,
    produccionesHoy: 0,
    operariosActivos: 0,
    productosActivos: 0
  });
  const [isLoading, setIsLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const [lineasRes, produccionRes, operariosRes, productosRes] = await Promise.all([
        api.get('/lineas'),
        api.get('/produccion'),
        api.get('/operarios?activo=true'),
        api.get('/productos?activo=true')
      ]);

      const lineas = lineasRes.data.data;
      const producciones = produccionRes.data.data;
      const hoy = new Date().toISOString().split('T')[0];

      // Obtener estado de cada línea
      const lineasConEstado = await Promise.all(
        lineas.map(async (linea) => {
          try {
            const estadoRes = await api.get(`/lineas/${linea.id}/estado-actual`);
            return { ...linea, ...estadoRes.data.data };
          } catch {
            return linea;
          }
        })
      );

      setStats({
        lineas: lineasConEstado,
        produccionesActivas: producciones.filter(p => ['en_progreso', 'pausada'].includes(p.estado)).length,
        produccionesHoy: producciones.filter(p => p.fecha_inicio?.startsWith(hoy)).length,
        operariosActivos: operariosRes.data.data.length,
        productosActivos: productosRes.data.data.length
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();

    // Escuchar actualizaciones en tiempo real
    socketService.on('produccion-update', fetchStats);
    socketService.on('produccion-started', fetchStats);
    socketService.on('produccion-paused', fetchStats);
    socketService.on('produccion-finished', fetchStats);

    return () => {
      socketService.off('produccion-update');
      socketService.off('produccion-started');
      socketService.off('produccion-paused');
      socketService.off('produccion-finished');
    };
  }, []);

  const getEstadoColor = (estado) => {
    switch (estado) {
      case 'en_progreso': return 'bg-emerald-500';
      case 'pausada': return 'bg-amber-500';
      default: return 'bg-slate-500';
    }
  };

  const getEstadoIcon = (estado) => {
    switch (estado) {
      case 'en_progreso': return <PlayIcon className="w-5 h-5" />;
      case 'pausada': return <PauseIcon className="w-5 h-5" />;
      default: return <ClockIcon className="w-5 h-5" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" text="Cargando dashboard..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-slate-400">Resumen del estado de producción</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-icon bg-gradient-to-br from-blue-500 to-blue-600">
            <CubeIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="stat-value">{stats.produccionesActivas}</p>
            <p className="stat-label">Producciones Activas</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-gradient-to-br from-emerald-500 to-emerald-600">
            <CheckCircleIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="stat-value">{stats.produccionesHoy}</p>
            <p className="stat-label">Producciones Hoy</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-gradient-to-br from-indigo-500 to-indigo-600">
            <UserGroupIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="stat-value">{stats.operariosActivos}</p>
            <p className="stat-label">Operarios Activos</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-gradient-to-br from-purple-500 to-purple-600">
            <BeakerIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="stat-value">{stats.productosActivos}</p>
            <p className="stat-label">Productos Activos</p>
          </div>
        </div>
      </div>

      {/* Líneas de Producción */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Estado de Líneas</h2>
          <Link to="/produccion" className="btn btn-primary btn-sm text-sm py-1.5 px-3">
            Ir a Producción
          </Link>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stats.lineas.map(linea => (
              <div 
                key={linea.id}
                className="bg-slate-800/50 rounded-xl p-5 border border-slate-700/50 hover:border-blue-500/30 transition-all"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-semibold text-white">{linea.nombre}</h3>
                    <p className="text-sm text-slate-400">{linea.descripcion || 'Sin descripción'}</p>
                  </div>
                  <div className={`p-2 rounded-lg ${linea.produccionActiva ? getEstadoColor(linea.produccionActiva.estado) : 'bg-slate-600'}`}>
                    {linea.produccionActiva ? getEstadoIcon(linea.produccionActiva.estado) : <ClockIcon className="w-5 h-5" />}
                  </div>
                </div>

                {linea.produccionActiva ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className={`status-indicator ${linea.produccionActiva.estado === 'en_progreso' ? 'active' : 'paused'}`} />
                      <span className="text-sm text-slate-300 capitalize">
                        {linea.produccionActiva.estado.replace('_', ' ')}
                      </span>
                    </div>
                    
                    <div className="bg-slate-900/50 rounded-lg p-3 space-y-2">
                      <p className="text-sm">
                        <span className="text-slate-500">Producto:</span>{' '}
                        <span className="text-white">{linea.produccionActiva.producto_nombre}</span>
                      </p>
                      <p className="text-sm">
                        <span className="text-slate-500">Lote:</span>{' '}
                        <span className="text-white">{linea.produccionActiva.numero_lote}</span>
                      </p>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Progreso:</span>
                        <span className="text-white font-mono">
                          {linea.produccionActiva.cantidad_producida || 0} / {linea.produccionActiva.cantidad_programada}
                        </span>
                      </div>
                      
                      {/* Progress bar */}
                      <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                          style={{ 
                            width: `${Math.min(100, ((linea.produccionActiva.cantidad_producida || 0) / linea.produccionActiva.cantidad_programada) * 100)}%` 
                          }}
                        />
                      </div>
                    </div>

                    {linea.paradaActiva && (
                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                        <p className="text-sm text-amber-400 font-medium">
                          ⏸️ Parada: {linea.paradaActiva.motivo_nombre}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-slate-500 text-sm">Sin producción activa</p>
                    <Link 
                      to="/produccion" 
                      className="text-blue-400 hover:text-blue-300 text-sm mt-2 inline-block"
                    >
                      Iniciar producción →
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

