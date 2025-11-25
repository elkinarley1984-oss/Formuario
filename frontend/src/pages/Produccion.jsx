import { useState, useEffect } from 'react';
import {
  PlayIcon,
  PauseIcon,
  StopIcon,
  ArrowPathIcon,
  PlusIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { useProduccionStore } from '../store/produccionStore';
import socketService from '../services/socket';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';

const Produccion = () => {
  const {
    lineas, operarios, productos, lotes, motivosParada,
    fetchLineas, fetchOperarios, fetchProductos, fetchLotes, fetchMotivosParada, fetchEstadoLinea,
    crearProduccion, iniciarProduccion, pausarProduccion, reanudarProduccion, finalizarProduccion,
    buscarProductoPorCodigo, actualizarCantidad
  } = useProduccionStore();

  const [selectedLinea, setSelectedLinea] = useState(null);
  const [estadoLinea, setEstadoLinea] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Modales
  const [showNuevaProduccion, setShowNuevaProduccion] = useState(false);
  const [showPausarModal, setShowPausarModal] = useState(false);
  const [showFinalizarModal, setShowFinalizarModal] = useState(false);
  
  // Form nueva producción
  const [formData, setFormData] = useState({
    lote_id: '',
    producto_id: '',
    cantidad_programada: '',
    operarios: [],
    observaciones: ''
  });
  const [codigoProducto, setCodigoProducto] = useState('');
  const [productoEncontrado, setProductoEncontrado] = useState(null);
  
  // Form pausa
  const [motivoParada, setMotivoParada] = useState('');
  const [observacionesPausa, setObservacionesPausa] = useState('');
  
  // Form finalizar
  const [cantidadFinal, setCantidadFinal] = useState('');
  const [cantidadDefectuosa, setCantidadDefectuosa] = useState('');

  useEffect(() => {
    const loadData = async () => {
      await Promise.all([
        fetchLineas(),
        fetchOperarios(),
        fetchProductos(),
        fetchMotivosParada()
      ]);
      setIsLoading(false);
    };
    loadData();
  }, []);

  useEffect(() => {
    if (selectedLinea) {
      loadEstadoLinea();
      socketService.joinLinea(selectedLinea);
      
      // Escuchar actualizaciones
      socketService.on('produccion-started', loadEstadoLinea);
      socketService.on('produccion-paused', loadEstadoLinea);
      socketService.on('produccion-resumed', loadEstadoLinea);
      socketService.on('produccion-finished', loadEstadoLinea);
      socketService.on('cantidad-updated', loadEstadoLinea);
      socketService.on('parada-created', loadEstadoLinea);
      socketService.on('parada-closed', loadEstadoLinea);
    }

    return () => {
      if (selectedLinea) {
        socketService.leaveLinea(selectedLinea);
        socketService.off('produccion-started');
        socketService.off('produccion-paused');
        socketService.off('produccion-resumed');
        socketService.off('produccion-finished');
        socketService.off('cantidad-updated');
        socketService.off('parada-created');
        socketService.off('parada-closed');
      }
    };
  }, [selectedLinea]);

  const loadEstadoLinea = async () => {
    if (selectedLinea) {
      const estado = await fetchEstadoLinea(selectedLinea);
      setEstadoLinea(estado);
    }
  };

  const handleBuscarProducto = async () => {
    if (!codigoProducto.trim()) return;
    
    const result = await buscarProductoPorCodigo(codigoProducto);
    if (result.success) {
      setProductoEncontrado(result.data);
      setFormData(prev => ({ ...prev, producto_id: result.data.id }));
      await fetchLotes(result.data.id);
      toast.success('Producto encontrado');
    } else {
      setProductoEncontrado(null);
      toast.error('Producto no encontrado');
    }
  };

  const handleCrearProduccion = async () => {
    if (!formData.producto_id || !formData.lote_id || !formData.cantidad_programada) {
      toast.error('Completa todos los campos requeridos');
      return;
    }

    const result = await crearProduccion({
      linea_id: selectedLinea,
      ...formData,
      cantidad_programada: parseInt(formData.cantidad_programada)
    });

    if (result.success) {
      toast.success('Producción creada');
      setShowNuevaProduccion(false);
      resetForm();
      loadEstadoLinea();
    } else {
      toast.error(result.message);
    }
  };

  const handleIniciar = async () => {
    if (!estadoLinea?.produccionActiva) return;
    
    const result = await iniciarProduccion(estadoLinea.produccionActiva.id);
    if (result.success) {
      toast.success('Producción iniciada');
      loadEstadoLinea();
    } else {
      toast.error(result.message);
    }
  };

  const handlePausar = async () => {
    if (!motivoParada) {
      toast.error('Selecciona un motivo de parada');
      return;
    }

    const result = await pausarProduccion(
      estadoLinea.produccionActiva.id,
      parseInt(motivoParada),
      observacionesPausa
    );

    if (result.success) {
      toast.success('Producción pausada');
      setShowPausarModal(false);
      setMotivoParada('');
      setObservacionesPausa('');
      loadEstadoLinea();
    } else {
      toast.error(result.message);
    }
  };

  const handleReanudar = async () => {
    const result = await reanudarProduccion(estadoLinea.produccionActiva.id);
    if (result.success) {
      toast.success('Producción reanudada');
      loadEstadoLinea();
    } else {
      toast.error(result.message);
    }
  };

  const handleFinalizar = async () => {
    if (!cantidadFinal) {
      toast.error('Ingresa la cantidad final');
      return;
    }

    const result = await finalizarProduccion(
      estadoLinea.produccionActiva.id,
      parseInt(cantidadFinal),
      parseInt(cantidadDefectuosa) || 0
    );

    if (result.success) {
      toast.success('Producción finalizada');
      setShowFinalizarModal(false);
      setCantidadFinal('');
      setCantidadDefectuosa('');
      loadEstadoLinea();
    } else {
      toast.error(result.message);
    }
  };

  const handleActualizarCantidad = async (cantidad) => {
    await actualizarCantidad(estadoLinea.produccionActiva.id, parseInt(cantidad));
  };

  const resetForm = () => {
    setFormData({
      lote_id: '',
      producto_id: '',
      cantidad_programada: '',
      operarios: [],
      observaciones: ''
    });
    setCodigoProducto('');
    setProductoEncontrado(null);
  };

  const toggleOperario = (operarioId) => {
    setFormData(prev => {
      const operarios = prev.operarios.includes(operarioId)
        ? prev.operarios.filter(id => id !== operarioId)
        : prev.operarios.length < 4
          ? [...prev.operarios, operarioId]
          : prev.operarios;
      return { ...prev, operarios };
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" text="Cargando..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Control de Producción</h1>
          <p className="text-slate-400">Gestiona las líneas de producción en tiempo real</p>
        </div>
      </div>

      {/* Selector de línea */}
      <div className="card p-4">
        <label className="label">Seleccionar Línea de Producción</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {lineas.map(linea => (
            <button
              key={linea.id}
              onClick={() => setSelectedLinea(linea.id)}
              className={`p-4 rounded-xl border-2 transition-all text-left ${
                selectedLinea === linea.id
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-700 hover:border-slate-600 bg-slate-800/50'
              }`}
            >
              <h3 className="font-semibold text-white">{linea.nombre}</h3>
              <p className="text-sm text-slate-400">{linea.descripcion}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Panel de producción */}
      {selectedLinea && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Estado actual */}
          <div className="lg:col-span-2 card">
            <div className="card-header flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {lineas.find(l => l.id === selectedLinea)?.nombre}
              </h2>
              <button onClick={loadEstadoLinea} className="btn btn-ghost btn-sm">
                <ArrowPathIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="card-body">
              {estadoLinea?.produccionActiva ? (
                <div className="space-y-6">
                  {/* Info del producto */}
                  <div className="bg-slate-800/50 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-3">
                      <span className={`status-indicator ${
                        estadoLinea.produccionActiva.estado === 'en_progreso' ? 'active' : 
                        estadoLinea.produccionActiva.estado === 'pausada' ? 'paused' : 'inactive'
                      }`} />
                      <span className="text-lg font-medium text-white capitalize">
                        {estadoLinea.produccionActiva.estado.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-slate-400">Producto</p>
                        <p className="text-white font-medium">{estadoLinea.produccionActiva.producto_nombre}</p>
                        <p className="text-sm text-slate-500">{estadoLinea.produccionActiva.producto_codigo}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-400">Lote</p>
                        <p className="text-white font-medium">{estadoLinea.produccionActiva.numero_lote}</p>
                      </div>
                    </div>

                    {/* Cantidad */}
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-slate-400">Progreso</span>
                        <span className="text-white font-mono">
                          {estadoLinea.produccionActiva.cantidad_producida || 0} / {estadoLinea.produccionActiva.cantidad_programada}
                        </span>
                      </div>
                      <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                          style={{ 
                            width: `${Math.min(100, ((estadoLinea.produccionActiva.cantidad_producida || 0) / estadoLinea.produccionActiva.cantidad_programada) * 100)}%` 
                          }}
                        />
                      </div>
                    </div>

                    {/* Input cantidad rápida */}
                    {estadoLinea.produccionActiva.estado === 'en_progreso' && (
                      <div>
                        <label className="label">Actualizar cantidad producida</label>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            defaultValue={estadoLinea.produccionActiva.cantidad_producida || 0}
                            className="input flex-1"
                            onBlur={e => handleActualizarCantidad(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Operarios */}
                  <div>
                    <p className="text-sm text-slate-400 mb-2">Operarios asignados</p>
                    <div className="flex flex-wrap gap-2">
                      {estadoLinea.operarios?.map(op => (
                        <span key={op.id} className="badge badge-info">
                          {op.nombre} {op.apellido}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Parada activa */}
                  {estadoLinea.paradaActiva && (
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
                      <p className="text-amber-400 font-medium mb-2">
                        ⏸️ Parada en curso: {estadoLinea.paradaActiva.motivo_nombre}
                      </p>
                      <p className="text-sm text-slate-400">
                        Inicio: {new Date(estadoLinea.paradaActiva.fecha_inicio).toLocaleString()}
                      </p>
                    </div>
                  )}

                  {/* Botones de control */}
                  <div className="flex flex-wrap gap-3">
                    {estadoLinea.produccionActiva.estado === 'pendiente' && (
                      <button onClick={handleIniciar} className="btn btn-success flex-1">
                        <PlayIcon className="w-5 h-5" />
                        Iniciar Producción
                      </button>
                    )}
                    
                    {estadoLinea.produccionActiva.estado === 'en_progreso' && (
                      <>
                        <button onClick={() => setShowPausarModal(true)} className="btn btn-warning flex-1">
                          <PauseIcon className="w-5 h-5" />
                          Pausar
                        </button>
                        <button onClick={() => setShowFinalizarModal(true)} className="btn btn-danger flex-1">
                          <StopIcon className="w-5 h-5" />
                          Finalizar
                        </button>
                      </>
                    )}
                    
                    {estadoLinea.produccionActiva.estado === 'pausada' && (
                      <>
                        <button onClick={handleReanudar} className="btn btn-success flex-1">
                          <PlayIcon className="w-5 h-5" />
                          Reanudar
                        </button>
                        <button onClick={() => setShowFinalizarModal(true)} className="btn btn-danger flex-1">
                          <StopIcon className="w-5 h-5" />
                          Finalizar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-slate-400 mb-4">No hay producción activa en esta línea</p>
                  <button
                    onClick={() => setShowNuevaProduccion(true)}
                    className="btn btn-primary"
                  >
                    <PlusIcon className="w-5 h-5" />
                    Nueva Producción
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Panel lateral */}
          <div className="card">
            <div className="card-header">
              <h3 className="font-semibold text-white">Información de Línea</h3>
            </div>
            <div className="card-body space-y-4">
              <div>
                <p className="text-sm text-slate-400">Capacidad/hora</p>
                <p className="text-xl font-bold text-white font-mono">
                  {lineas.find(l => l.id === selectedLinea)?.capacidad_hora || 0}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-400">Estado</p>
                <span className={`badge ${
                  lineas.find(l => l.id === selectedLinea)?.estado === 'activa' 
                    ? 'badge-success' 
                    : 'badge-warning'
                }`}>
                  {lineas.find(l => l.id === selectedLinea)?.estado}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nueva Producción */}
      <Modal
        isOpen={showNuevaProduccion}
        onClose={() => { setShowNuevaProduccion(false); resetForm(); }}
        title="Nueva Producción"
        size="lg"
      >
        <div className="space-y-5">
          {/* Buscar producto */}
          <div>
            <label className="label">Código del Producto</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={codigoProducto}
                onChange={e => setCodigoProducto(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleBuscarProducto()}
                placeholder="Escanear o ingresar código"
                className="input flex-1"
              />
              <button onClick={handleBuscarProducto} className="btn btn-primary">
                <MagnifyingGlassIcon className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Producto encontrado */}
          {productoEncontrado && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4">
              <p className="text-emerald-400 font-medium">{productoEncontrado.nombre}</p>
              <p className="text-sm text-slate-400">
                {productoEncontrado.presentacion} - {productoEncontrado.marca}
              </p>
            </div>
          )}

          {/* Lote */}
          <div>
            <label className="label">Lote</label>
            <select
              value={formData.lote_id}
              onChange={e => setFormData({ ...formData, lote_id: e.target.value })}
              className="input"
              disabled={!productoEncontrado}
            >
              <option value="">Seleccionar lote</option>
              {lotes.map(lote => (
                <option key={lote.id} value={lote.id}>{lote.numero_lote}</option>
              ))}
            </select>
          </div>

          {/* Cantidad */}
          <div>
            <label className="label">Cantidad Programada</label>
            <input
              type="number"
              value={formData.cantidad_programada}
              onChange={e => setFormData({ ...formData, cantidad_programada: e.target.value })}
              className="input"
              placeholder="0"
            />
          </div>

          {/* Operarios */}
          <div>
            <label className="label">Operarios (máx. 4)</label>
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
              {operarios.map(op => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => toggleOperario(op.id)}
                  className={`p-2 rounded-lg text-left text-sm transition-all ${
                    formData.operarios.includes(op.id)
                      ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                  } border`}
                >
                  {op.nombre} {op.apellido}
                </button>
              ))}
            </div>
          </div>

          {/* Observaciones */}
          <div>
            <label className="label">Observaciones</label>
            <textarea
              value={formData.observaciones}
              onChange={e => setFormData({ ...formData, observaciones: e.target.value })}
              className="input"
              rows={2}
            />
          </div>

          {/* Botones */}
          <div className="flex gap-3">
            <button
              onClick={() => { setShowNuevaProduccion(false); resetForm(); }}
              className="btn btn-secondary flex-1"
            >
              Cancelar
            </button>
            <button
              onClick={handleCrearProduccion}
              className="btn btn-primary flex-1"
            >
              Crear Producción
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Pausar */}
      <Modal
        isOpen={showPausarModal}
        onClose={() => setShowPausarModal(false)}
        title="Registrar Parada"
      >
        <div className="space-y-5">
          <div>
            <label className="label">Motivo de Parada</label>
            <select
              value={motivoParada}
              onChange={e => setMotivoParada(e.target.value)}
              className="input"
            >
              <option value="">Seleccionar motivo</option>
              {motivosParada.map(m => (
                <option key={m.id} value={m.id}>{m.nombre}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Observaciones</label>
            <textarea
              value={observacionesPausa}
              onChange={e => setObservacionesPausa(e.target.value)}
              className="input"
              rows={3}
            />
          </div>

          <div className="flex gap-3">
            <button onClick={() => setShowPausarModal(false)} className="btn btn-secondary flex-1">
              Cancelar
            </button>
            <button onClick={handlePausar} className="btn btn-warning flex-1">
              <PauseIcon className="w-5 h-5" />
              Pausar Producción
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Finalizar */}
      <Modal
        isOpen={showFinalizarModal}
        onClose={() => setShowFinalizarModal(false)}
        title="Finalizar Producción"
      >
        <div className="space-y-5">
          <div className="bg-slate-800/50 rounded-xl p-4">
            <p className="text-sm text-slate-400">Cantidad programada</p>
            <p className="text-2xl font-bold text-white font-mono">
              {estadoLinea?.produccionActiva?.cantidad_programada || 0}
            </p>
          </div>

          <div>
            <label className="label">Cantidad Final Producida</label>
            <input
              type="number"
              value={cantidadFinal}
              onChange={e => setCantidadFinal(e.target.value)}
              className="input"
              placeholder="0"
            />
          </div>

          <div>
            <label className="label">Cantidad Defectuosa</label>
            <input
              type="number"
              value={cantidadDefectuosa}
              onChange={e => setCantidadDefectuosa(e.target.value)}
              className="input"
              placeholder="0"
            />
          </div>

          <div className="flex gap-3">
            <button onClick={() => setShowFinalizarModal(false)} className="btn btn-secondary flex-1">
              Cancelar
            </button>
            <button onClick={handleFinalizar} className="btn btn-danger flex-1">
              <StopIcon className="w-5 h-5" />
              Finalizar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Produccion;

