import { useState, useEffect } from 'react';
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { useAuthStore } from '../store/authStore';

const Lotes = () => {
  const { user } = useAuthStore();
  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingLote, setEditingLote] = useState(null);
  const [formData, setFormData] = useState({
    numero_lote: '',
    producto_id: '',
    fecha_fabricacion: '',
    fecha_vencimiento: '',
    observaciones: ''
  });

  const canEdit = ['admin', 'supervisor'].includes(user?.rol);

  const fetchLotes = async () => {
    try {
      const [lotesRes, productosRes] = await Promise.all([
        api.get('/lotes'),
        api.get('/productos?activo=true')
      ]);
      setLotes(lotesRes.data.data);
      setProductos(productosRes.data.data);
    } catch (error) {
      toast.error('Error cargando datos');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLotes();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (editingLote) {
        await api.put(`/lotes/${editingLote.id}`, formData);
        toast.success('Lote actualizado');
      } else {
        await api.post('/lotes', formData);
        toast.success('Lote creado');
      }
      
      setShowModal(false);
      resetForm();
      fetchLotes();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error guardando lote');
    }
  };

  const handleEdit = (lote) => {
    setEditingLote(lote);
    setFormData({
      numero_lote: lote.numero_lote,
      producto_id: lote.producto_id,
      fecha_fabricacion: lote.fecha_fabricacion?.split('T')[0] || '',
      fecha_vencimiento: lote.fecha_vencimiento?.split('T')[0] || '',
      observaciones: lote.observaciones || ''
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Estás seguro de eliminar este lote?')) return;
    
    try {
      await api.delete(`/lotes/${id}`);
      toast.success('Lote eliminado');
      fetchLotes();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error eliminando lote');
    }
  };

  const resetForm = () => {
    setEditingLote(null);
    setFormData({
      numero_lote: '',
      producto_id: '',
      fecha_fabricacion: '',
      fecha_vencimiento: '',
      observaciones: ''
    });
  };

  const columns = [
    { key: 'numero_lote', label: 'Número de Lote' },
    { key: 'producto_nombre', label: 'Producto' },
    { key: 'producto_codigo', label: 'Código' },
    { 
      key: 'fecha_fabricacion', 
      label: 'Fabricación',
      render: (value) => value ? new Date(value).toLocaleDateString() : '-'
    },
    { 
      key: 'fecha_vencimiento', 
      label: 'Vencimiento',
      render: (value) => value ? new Date(value).toLocaleDateString() : '-'
    },
    ...(canEdit ? [{
      key: 'actions',
      label: 'Acciones',
      sortable: false,
      render: (_, row) => (
        <div className="flex gap-2">
          <button
            onClick={() => handleEdit(row)}
            className="p-1.5 hover:bg-slate-700 rounded-lg"
            title="Editar"
          >
            <PencilIcon className="w-4 h-4 text-blue-400" />
          </button>
          {user?.rol === 'admin' && (
            <button
              onClick={() => handleDelete(row.id)}
              className="p-1.5 hover:bg-slate-700 rounded-lg"
              title="Eliminar"
            >
              <TrashIcon className="w-4 h-4 text-red-400" />
            </button>
          )}
        </div>
      )
    }] : [])
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Lotes</h1>
          <p className="text-slate-400">Gestión de lotes de producción</p>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={lotes}
            isLoading={isLoading}
            searchPlaceholder="Buscar por número de lote..."
            emptyMessage="No hay lotes registrados"
            actions={canEdit && (
              <button onClick={() => { resetForm(); setShowModal(true); }} className="btn btn-primary">
                <PlusIcon className="w-5 h-5" />
                Nuevo Lote
              </button>
            )}
          />
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <Modal
        isOpen={showModal}
        onClose={() => { setShowModal(false); resetForm(); }}
        title={editingLote ? 'Editar Lote' : 'Nuevo Lote'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Número de Lote *</label>
            <input
              type="text"
              value={formData.numero_lote}
              onChange={e => setFormData({ ...formData, numero_lote: e.target.value })}
              className="input"
              required
            />
          </div>

          <div>
            <label className="label">Producto *</label>
            <select
              value={formData.producto_id}
              onChange={e => setFormData({ ...formData, producto_id: e.target.value })}
              className="input"
              required
            >
              <option value="">Seleccionar producto</option>
              {productos.map(p => (
                <option key={p.id} value={p.id}>
                  {p.codigo} - {p.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Fecha de Fabricación</label>
              <input
                type="date"
                value={formData.fecha_fabricacion}
                onChange={e => setFormData({ ...formData, fecha_fabricacion: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="label">Fecha de Vencimiento</label>
              <input
                type="date"
                value={formData.fecha_vencimiento}
                onChange={e => setFormData({ ...formData, fecha_vencimiento: e.target.value })}
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="label">Observaciones</label>
            <textarea
              value={formData.observaciones}
              onChange={e => setFormData({ ...formData, observaciones: e.target.value })}
              className="input"
              rows={2}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => { setShowModal(false); resetForm(); }}
              className="btn btn-secondary flex-1"
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary flex-1">
              {editingLote ? 'Actualizar' : 'Crear'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Lotes;

