import { useState, useEffect } from 'react';
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { useAuthStore } from '../store/authStore';

const Lineas = () => {
  const { user } = useAuthStore();
  const [lineas, setLineas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingLinea, setEditingLinea] = useState(null);
  const [formData, setFormData] = useState({
    nombre: '',
    descripcion: '',
    capacidad_hora: '',
    estado: 'activa'
  });

  const isAdmin = user?.rol === 'admin';

  const fetchLineas = async () => {
    try {
      const response = await api.get('/lineas');
      setLineas(response.data.data);
    } catch (error) {
      toast.error('Error cargando líneas');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLineas();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (editingLinea) {
        await api.put(`/lineas/${editingLinea.id}`, {
          ...formData,
          capacidad_hora: parseInt(formData.capacidad_hora) || 0
        });
        toast.success('Línea actualizada');
      } else {
        await api.post('/lineas', {
          ...formData,
          capacidad_hora: parseInt(formData.capacidad_hora) || 0
        });
        toast.success('Línea creada');
      }
      
      setShowModal(false);
      resetForm();
      fetchLineas();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error guardando línea');
    }
  };

  const handleEdit = (linea) => {
    setEditingLinea(linea);
    setFormData({
      nombre: linea.nombre,
      descripcion: linea.descripcion || '',
      capacidad_hora: linea.capacidad_hora?.toString() || '',
      estado: linea.estado
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Estás seguro de eliminar esta línea?')) return;
    
    try {
      await api.delete(`/lineas/${id}`);
      toast.success('Línea eliminada');
      fetchLineas();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error eliminando línea');
    }
  };

  const resetForm = () => {
    setEditingLinea(null);
    setFormData({
      nombre: '',
      descripcion: '',
      capacidad_hora: '',
      estado: 'activa'
    });
  };

  const getEstadoBadge = (estado) => {
    const badges = {
      activa: 'badge-success',
      inactiva: 'badge-danger',
      mantenimiento: 'badge-warning'
    };
    return badges[estado] || 'badge-neutral';
  };

  const columns = [
    { key: 'nombre', label: 'Nombre' },
    { key: 'descripcion', label: 'Descripción' },
    { 
      key: 'capacidad_hora', 
      label: 'Capacidad/Hora',
      render: (value) => (
        <span className="font-mono">{value || 0}</span>
      )
    },
    { 
      key: 'estado', 
      label: 'Estado',
      render: (value) => (
        <span className={`badge ${getEstadoBadge(value)}`}>
          {value}
        </span>
      )
    },
    ...(isAdmin ? [{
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
          <button
            onClick={() => handleDelete(row.id)}
            className="p-1.5 hover:bg-slate-700 rounded-lg"
            title="Eliminar"
          >
            <TrashIcon className="w-4 h-4 text-red-400" />
          </button>
        </div>
      )
    }] : [])
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Líneas de Producción</h1>
          <p className="text-slate-400">Configuración de líneas de trabajo</p>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={lineas}
            isLoading={isLoading}
            searchPlaceholder="Buscar línea..."
            emptyMessage="No hay líneas registradas"
            actions={isAdmin && (
              <button onClick={() => { resetForm(); setShowModal(true); }} className="btn btn-primary">
                <PlusIcon className="w-5 h-5" />
                Nueva Línea
              </button>
            )}
          />
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <Modal
        isOpen={showModal}
        onClose={() => { setShowModal(false); resetForm(); }}
        title={editingLinea ? 'Editar Línea' : 'Nueva Línea'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Nombre *</label>
            <input
              type="text"
              value={formData.nombre}
              onChange={e => setFormData({ ...formData, nombre: e.target.value })}
              className="input"
              required
            />
          </div>

          <div>
            <label className="label">Descripción</label>
            <textarea
              value={formData.descripcion}
              onChange={e => setFormData({ ...formData, descripcion: e.target.value })}
              className="input"
              rows={2}
            />
          </div>

          <div>
            <label className="label">Capacidad por Hora</label>
            <input
              type="number"
              value={formData.capacidad_hora}
              onChange={e => setFormData({ ...formData, capacidad_hora: e.target.value })}
              className="input"
              placeholder="0"
            />
          </div>

          <div>
            <label className="label">Estado</label>
            <select
              value={formData.estado}
              onChange={e => setFormData({ ...formData, estado: e.target.value })}
              className="input"
            >
              <option value="activa">Activa</option>
              <option value="inactiva">Inactiva</option>
              <option value="mantenimiento">En Mantenimiento</option>
            </select>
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
              {editingLinea ? 'Actualizar' : 'Crear'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Lineas;

