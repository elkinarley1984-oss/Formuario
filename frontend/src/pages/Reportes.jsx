import { useState, useEffect } from 'react';
import { ArrowDownTrayIcon, FunnelIcon, ChartBarIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../services/api';
import DataTable from '../components/DataTable';
import LoadingSpinner from '../components/LoadingSpinner';

const Reportes = () => {
  const [producciones, setProducciones] = useState([]);
  const [paradas, setParadas] = useState([]);
  const [lineas, setLineas] = useState([]);
  const [resumenParadas, setResumenParadas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('produccion');
  const [filters, setFilters] = useState({
    fecha_inicio: new Date().toISOString().split('T')[0],
    fecha_fin: new Date().toISOString().split('T')[0],
    linea_id: ''
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams(filters).toString();
      
      const [prodRes, paradasRes, lineasRes, resumenRes] = await Promise.all([
        api.get(`/produccion?${params}`),
        api.get(`/paradas?${params}`),
        api.get('/lineas'),
        api.get(`/paradas/resumen/por-motivo?${params}`)
      ]);

      setProducciones(prodRes.data.data);
      setParadas(paradasRes.data.data);
      setLineas(lineasRes.data.data);
      setResumenParadas(resumenRes.data.data);
    } catch (error) {
      toast.error('Error cargando datos');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleFilter = () => {
    fetchData();
  };

  const handleExport = () => {
    const params = new URLSearchParams(filters).toString();
    window.open(`${api.defaults.baseURL}/export/produccion?${params}`, '_blank');
  };

  const getEstadoBadge = (estado) => {
    const badges = {
      pendiente: 'badge-neutral',
      en_progreso: 'badge-info',
      pausada: 'badge-warning',
      completada: 'badge-success',
      cancelada: 'badge-danger'
    };
    return badges[estado] || 'badge-neutral';
  };

  const produccionColumns = [
    { key: 'linea_nombre', label: 'Línea' },
    { key: 'numero_lote', label: 'Lote' },
    { key: 'producto_nombre', label: 'Producto' },
    { 
      key: 'cantidad_programada', 
      label: 'Programada',
      render: (value) => <span className="font-mono">{value}</span>
    },
    { 
      key: 'cantidad_producida', 
      label: 'Producida',
      render: (value) => <span className="font-mono">{value || 0}</span>
    },
    { 
      key: 'fecha_inicio', 
      label: 'Inicio',
      render: (value) => value ? new Date(value).toLocaleString() : '-'
    },
    { 
      key: 'estado', 
      label: 'Estado',
      render: (value) => (
        <span className={`badge ${getEstadoBadge(value)}`}>
          {value?.replace('_', ' ')}
        </span>
      )
    }
  ];

  const paradasColumns = [
    { key: 'linea_nombre', label: 'Línea' },
    { key: 'producto_nombre', label: 'Producto' },
    { key: 'motivo_nombre', label: 'Motivo' },
    { 
      key: 'fecha_inicio', 
      label: 'Inicio',
      render: (value) => value ? new Date(value).toLocaleString() : '-'
    },
    { 
      key: 'fecha_fin', 
      label: 'Fin',
      render: (value) => value ? new Date(value).toLocaleString() : '-'
    },
    { 
      key: 'duracion_minutos', 
      label: 'Duración',
      render: (value) => value ? `${value} min` : '-'
    },
    { 
      key: 'estado', 
      label: 'Estado',
      render: (value) => (
        <span className={`badge ${value === 'cerrada' ? 'badge-success' : 'badge-warning'}`}>
          {value === 'cerrada' ? 'Cerrada' : 'En curso'}
        </span>
      )
    }
  ];

  // Calcular estadísticas
  const stats = {
    totalProducciones: producciones.length,
    completadas: producciones.filter(p => p.estado === 'completada').length,
    totalProducido: producciones.reduce((sum, p) => sum + (p.cantidad_producida || 0), 0),
    totalParadas: paradas.length,
    tiempoParadas: paradas.reduce((sum, p) => sum + (p.duracion_minutos || 0), 0)
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Reportes</h1>
          <p className="text-slate-400">Análisis de producción y paradas</p>
        </div>
        <button onClick={handleExport} className="btn btn-primary">
          <ArrowDownTrayIcon className="w-5 h-5" />
          Exportar Excel
        </button>
      </div>

      {/* Filtros */}
      <div className="card p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="label">Fecha Inicio</label>
            <input
              type="date"
              value={filters.fecha_inicio}
              onChange={e => setFilters({ ...filters, fecha_inicio: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Fecha Fin</label>
            <input
              type="date"
              value={filters.fecha_fin}
              onChange={e => setFilters({ ...filters, fecha_fin: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Línea</label>
            <select
              value={filters.linea_id}
              onChange={e => setFilters({ ...filters, linea_id: e.target.value })}
              className="input"
            >
              <option value="">Todas las líneas</option>
              {lineas.map(l => (
                <option key={l.id} value={l.id}>{l.nombre}</option>
              ))}
            </select>
          </div>
          <button onClick={handleFilter} className="btn btn-primary">
            <FunnelIcon className="w-5 h-5" />
            Filtrar
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-12">
          <LoadingSpinner size="lg" text="Cargando reportes..." />
        </div>
      ) : (
        <>
          {/* Estadísticas */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="stat-card">
              <div>
                <p className="stat-value">{stats.totalProducciones}</p>
                <p className="stat-label">Total Producciones</p>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <p className="stat-value text-emerald-400">{stats.completadas}</p>
                <p className="stat-label">Completadas</p>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <p className="stat-value text-blue-400">{stats.totalProducido.toLocaleString()}</p>
                <p className="stat-label">Unidades Producidas</p>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <p className="stat-value text-amber-400">{stats.totalParadas}</p>
                <p className="stat-label">Total Paradas</p>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <p className="stat-value text-red-400">{stats.tiempoParadas}</p>
                <p className="stat-label">Minutos en Paradas</p>
              </div>
            </div>
          </div>

          {/* Resumen de paradas por motivo */}
          {resumenParadas.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h3 className="font-semibold text-white flex items-center gap-2">
                  <ChartBarIcon className="w-5 h-5" />
                  Resumen de Paradas por Motivo
                </h3>
              </div>
              <div className="card-body">
                <div className="space-y-3">
                  {resumenParadas.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-4">
                      <div 
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="flex-1">
                        <div className="flex justify-between mb-1">
                          <span className="text-sm text-slate-300">{item.motivo}</span>
                          <span className="text-sm text-slate-400">
                            {item.cantidad} paradas - {item.duracion_total || 0} min
                          </span>
                        </div>
                        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all"
                            style={{ 
                              backgroundColor: item.color,
                              width: `${Math.min(100, (item.duracion_total / stats.tiempoParadas) * 100)}%`
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="card">
            <div className="border-b border-slate-700/50">
              <div className="flex">
                <button
                  onClick={() => setActiveTab('produccion')}
                  className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'produccion'
                      ? 'border-blue-500 text-blue-400'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  Producción ({producciones.length})
                </button>
                <button
                  onClick={() => setActiveTab('paradas')}
                  className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'paradas'
                      ? 'border-blue-500 text-blue-400'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  Paradas ({paradas.length})
                </button>
              </div>
            </div>
            <div className="card-body">
              {activeTab === 'produccion' ? (
                <DataTable
                  columns={produccionColumns}
                  data={producciones}
                  searchable={true}
                  searchPlaceholder="Buscar producción..."
                  emptyMessage="No hay producciones en el período seleccionado"
                />
              ) : (
                <DataTable
                  columns={paradasColumns}
                  data={paradas}
                  searchable={true}
                  searchPlaceholder="Buscar parada..."
                  emptyMessage="No hay paradas en el período seleccionado"
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Reportes;

