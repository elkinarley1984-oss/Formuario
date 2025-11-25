import { useState, useEffect } from 'react';
import { PlusIcon, PencilIcon, TrashIcon, ArrowUpTrayIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import CSVImport from '../components/CSVImport';
import { useAuthStore } from '../store/authStore';

const Productos = () => {
  const { user } = useAuthStore();
  const [productos, setProductos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingProducto, setEditingProducto] = useState(null);
  const [formData, setFormData] = useState({
    codigo: '',
    nombre: '',
    presentacion: '',
    marca: '',
    descripcion: '',
    unidad_medida: 'unidad'
  });

  const canEdit = ['admin', 'supervisor'].includes(user?.rol);

  const fetchProductos = async () => {
    try {
      const response = await api.get('/productos');
      setProductos(response.data.data);
    } catch (error) {
      toast.error('Error cargando productos');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProductos();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (editingProducto) {
        await api.put(`/productos/${editingProducto.id}`, formData);
        toast.success('Producto actualizado');
      } else {
        await api.post('/productos', formData);
        toast.success('Producto creado');
      }
      
      setShowModal(false);
      resetForm();
      fetchProductos();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error guardando producto');
    }
  };

  const handleEdit = (producto) => {
    setEditingProducto(producto);
    setFormData({
      codigo: producto.codigo,
      nombre: producto.nombre,
      presentacion: producto.presentacion || '',
      marca: producto.marca || '',
      descripcion: producto.descripcion || '',
      unidad_medida: producto.unidad_medida || 'unidad'
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Estás seguro de eliminar este producto?')) return;
    
    try {
      await api.delete(`/productos/${id}`);
      toast.success('Producto eliminado');
      fetchProductos();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error eliminando producto');
    }
  };

  const handleExport = () => {
    window.open(`${api.defaults.baseURL}/export/productos`, '_blank');
  };

  const resetForm = () => {
    setEditingProducto(null);
    setFormData({
      codigo: '',
      nombre: '',
      presentacion: '',
      marca: '',
      descripcion: '',
      unidad_medida: 'unidad'
    });
  };

  const columns = [
    { key: 'codigo', label: 'Código' },
    { key: 'nombre', label: 'Nombre' },
    { key: 'presentacion', label: 'Presentación' },
    { key: 'marca', label: 'Marca' },
    { key: 'unidad_medida', label: 'Unidad' },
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
          <h1 className="text-2xl font-bold text-white">Productos</h1>
          <p className="text-slate-400">Catálogo de productos de producción</p>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={productos}
            isLoading={isLoading}
            searchPlaceholder="Buscar por código, nombre, marca..."
            emptyMessage="No hay productos registrados"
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
                  Nuevo Producto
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
        title={editingProducto ? 'Editar Producto' : 'Nuevo Producto'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Código *</label>
              <input
                type="text"
                value={formData.codigo}
                onChange={e => setFormData({ ...formData, codigo: e.target.value })}
                className="input"
                required
              />
            </div>
            <div>
              <label className="label">Unidad de Medida</label>
              <select
                value={formData.unidad_medida}
                onChange={e => setFormData({ ...formData, unidad_medida: e.target.value })}
                className="input"
              >
                <option value="unidad">Unidad</option>
                <option value="kg">Kilogramo</option>
                <option value="g">Gramo</option>
                <option value="l">Litro</option>
                <option value="ml">Mililitro</option>
                <option value="caja">Caja</option>
                <option value="paquete">Paquete</option>
              </select>
            </div>
            <div className="col-span-2">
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
              <label className="label">Presentación</label>
              <input
                type="text"
                value={formData.presentacion}
                onChange={e => setFormData({ ...formData, presentacion: e.target.value })}
                className="input"
                placeholder="ej: 500g, 1L"
              />
            </div>
            <div>
              <label className="label">Marca</label>
              <input
                type="text"
                value={formData.marca}
                onChange={e => setFormData({ ...formData, marca: e.target.value })}
                className="input"
              />
            </div>
            <div className="col-span-2">
              <label className="label">Descripción</label>
              <textarea
                value={formData.descripcion}
                onChange={e => setFormData({ ...formData, descripcion: e.target.value })}
                className="input"
                rows={2}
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
              {editingProducto ? 'Actualizar' : 'Crear'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Importar */}
      <Modal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="Importar Productos"
      >
        <CSVImport
          type="productos"
          onSuccess={() => {
            fetchProductos();
            setShowImportModal(false);
          }}
          onClose={() => setShowImportModal(false)}
        />
      </Modal>
    </div>
  );
};

export default Productos;

