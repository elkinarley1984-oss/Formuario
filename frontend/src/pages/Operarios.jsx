import { useState, useEffect } from 'react';
import { PlusIcon, PencilIcon, TrashIcon, ArrowUpTrayIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import CSVImport from '../components/CSVImport';
import { useAuthStore } from '../store/authStore';

const Operarios = () => {
  const { user } = useAuthStore();
  const [operarios, setOperarios] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingOperario, setEditingOperario] = useState(null);
  const [formData, setFormData] = useState({
    cedula: '',
    nombre: '',
    apellido: '',
    cargo: '',
    telefono: '',
    email: ''
  });

  const canEdit = ['admin', 'supervisor'].includes(user?.rol);

  const fetchOperarios = async () => {
    try {
      const response = await api.get('/operarios');
      setOperarios(response.data.data);
    } catch (error) {
      toast.error('Error cargando operarios');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOperarios();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (editingOperario) {
        await api.put(`/operarios/${editingOperario.id}`, formData);
        toast.success('Operario actualizado');
      } else {
        await api.post('/operarios', formData);
        toast.success('Operario creado');
      }
      
      setShowModal(false);
      resetForm();
      fetchOperarios();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error guardando operario');
    }
  };

  const handleEdit = (operario) => {
    setEditingOperario(operario);
    setFormData({
      cedula: operario.cedula,
      nombre: operario.nombre,
      apellido: operario.apellido,
      cargo: operario.cargo || '',
      telefono: operario.telefono || '',
      email: operario.email || ''
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Estás seguro de eliminar este operario?')) return;
    
    try {
      await api.delete(`/operarios/${id}`);
      toast.success('Operario eliminado');
      fetchOperarios();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error eliminando operario');
    }
  };

  const handleExport = () => {
    window.open(`${api.defaults.baseURL}/export/operarios`, '_blank');
  };

  const resetForm = () => {
    setEditingOperario(null);
    setFormData({
      cedula: '',
      nombre: '',
      apellido: '',
      cargo: '',
      telefono: '',
      email: ''
    });
  };

  const columns = [
    { key: 'cedula', label: 'Cédula' },
    { key: 'nombre', label: 'Nombre' },
    { key: 'apellido', label: 'Apellido' },
    { key: 'cargo', label: 'Cargo' },
    { key: 'telefono', label: 'Teléfono' },
    { 
      key: 'activo', 
      label: 'Estado',
      render: (value) => (
        <span className={`badge ${value ? 'badge-success' : 'badge-danger'}`}>
          {value ? 'Activo' : 'Inactivo'}
        </span>
      )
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
          <h1 className="text-2xl font-bold text-white">Operarios</h1>
          <p className="text-slate-400">Gestión del personal de producción</p>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={operarios}
            isLoading={isLoading}
            searchPlaceholder="Buscar por nombre, cédula..."
            emptyMessage="No hay operarios registrados"
            actions={canEdit && (
              <>
                <button onClick={handleExport} className="btn btn-secondary">
                  <ArrowDownTrayIcon className="w-5 h-5" />
                  Exportar
                </button>
                <button onClick={() => setShowImportModal(true)} className="btn btn-secondary">
                  <ArrowUpTrayIcon className="w-5 h-5" />
                  Importar CSV
                </button>
                <button onClick={() => { resetForm(); setShowModal(true); }} className="btn btn-primary">
                  <PlusIcon className="w-5 h-5" />
                  Nuevo Operario
                </button>
              </>
            )}
          />
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <Modal
        isOpen={showModal}
        onClose={() => { setShowModal(false); resetForm(); }}
        title={editingOperario ? 'Editar Operario' : 'Nuevo Operario'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Cédula *</label>
              <input
                type="text"
                value={formData.cedula}
                onChange={e => setFormData({ ...formData, cedula: e.target.value })}
                className="input"
                required
              />
            </div>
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
              <label className="label">Apellido *</label>
              <input
                type="text"
                value={formData.apellido}
                onChange={e => setFormData({ ...formData, apellido: e.target.value })}
                className="input"
                required
              />
            </div>
            <div>
              <label className="label">Cargo</label>
              <input
                type="text"
                value={formData.cargo}
                onChange={e => setFormData({ ...formData, cargo: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="label">Teléfono</label>
              <input
                type="tel"
                value={formData.telefono}
                onChange={e => setFormData({ ...formData, telefono: e.target.value })}
                className="input"
              />
            </div>
            <div className="col-span-2">
              <label className="label">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                className="input"
              />
            </div>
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
              {editingOperario ? 'Actualizar' : 'Crear'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Importar */}
      <Modal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="Importar Operarios"
      >
        <CSVImport
          type="operarios"
          onSuccess={() => {
            fetchOperarios();
            setShowImportModal(false);
          }}
          onClose={() => setShowImportModal(false)}
        />
      </Modal>
    </div>
  );
};

export default Operarios;

