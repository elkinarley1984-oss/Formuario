import { useState, useEffect } from 'react';
import { PlusIcon, PencilIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';

const Usuarios = () => {
  const [usuarios, setUsuarios] = useState([]);
  const [lineas, setLineas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUsuario, setEditingUsuario] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    nombre: '',
    apellido: '',
    rol: 'operario',
    linea_asignada: '',
    activo: true
  });

  const fetchData = async () => {
    try {
      const [usuariosRes, lineasRes] = await Promise.all([
        api.get('/auth/users'),
        api.get('/lineas')
      ]);
      setUsuarios(usuariosRes.data.data);
      setLineas(lineasRes.data.data);
    } catch (error) {
      toast.error('Error cargando usuarios');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (editingUsuario) {
        await api.put(`/auth/users/${editingUsuario.id}`, {
          nombre: formData.nombre,
          apellido: formData.apellido,
          email: formData.email,
          rol: formData.rol,
          linea_asignada: formData.linea_asignada || null,
          activo: formData.activo
        });
        toast.success('Usuario actualizado');
      } else {
        await api.post('/auth/register', formData);
        toast.success('Usuario creado');
      }
      
      setShowModal(false);
      resetForm();
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error guardando usuario');
    }
  };

  const handleEdit = (usuario) => {
    setEditingUsuario(usuario);
    setFormData({
      username: usuario.username,
      email: usuario.email,
      password: '',
      nombre: usuario.nombre,
      apellido: usuario.apellido,
      rol: usuario.rol,
      linea_asignada: usuario.linea_asignada || '',
      activo: usuario.activo
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setEditingUsuario(null);
    setFormData({
      username: '',
      email: '',
      password: '',
      nombre: '',
      apellido: '',
      rol: 'operario',
      linea_asignada: '',
      activo: true
    });
  };

  const getRolBadge = (rol) => {
    const badges = {
      admin: 'badge-danger',
      supervisor: 'badge-warning',
      operario: 'badge-info'
    };
    return badges[rol] || 'badge-neutral';
  };

  const columns = [
    { key: 'username', label: 'Usuario' },
    { key: 'email', label: 'Email' },
    { 
      key: 'nombre', 
      label: 'Nombre',
      render: (_, row) => `${row.nombre} ${row.apellido}`
    },
    { 
      key: 'rol', 
      label: 'Rol',
      render: (value) => (
        <span className={`badge ${getRolBadge(value)}`}>
          {value}
        </span>
      )
    },
    { 
      key: 'linea_asignada', 
      label: 'Línea Asignada',
      render: (value) => {
        const linea = lineas.find(l => l.id === value);
        return linea ? linea.nombre : '-';
      }
    },
    { 
      key: 'activo', 
      label: 'Estado',
      render: (value) => (
        <span className={`badge ${value ? 'badge-success' : 'badge-danger'}`}>
          {value ? 'Activo' : 'Inactivo'}
        </span>
      )
    },
    { 
      key: 'ultimo_acceso', 
      label: 'Último Acceso',
      render: (value) => value ? new Date(value).toLocaleString() : 'Nunca'
    },
    {
      key: 'actions',
      label: 'Acciones',
      sortable: false,
      render: (_, row) => (
        <button
          onClick={() => handleEdit(row)}
          className="p-1.5 hover:bg-slate-700 rounded-lg"
          title="Editar"
        >
          <PencilIcon className="w-4 h-4 text-blue-400" />
        </button>
      )
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Usuarios</h1>
          <p className="text-slate-400">Gestión de usuarios del sistema</p>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={usuarios}
            isLoading={isLoading}
            searchPlaceholder="Buscar usuario..."
            emptyMessage="No hay usuarios registrados"
            actions={
              <button onClick={() => { resetForm(); setShowModal(true); }} className="btn btn-primary">
                <PlusIcon className="w-5 h-5" />
                Nuevo Usuario
              </button>
            }
          />
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <Modal
        isOpen={showModal}
        onClose={() => { setShowModal(false); resetForm(); }}
        title={editingUsuario ? 'Editar Usuario' : 'Nuevo Usuario'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {!editingUsuario && (
              <div className="col-span-2">
                <label className="label">Usuario *</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                  className="input"
                  required={!editingUsuario}
                />
              </div>
            )}
            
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

            <div className="col-span-2">
              <label className="label">Email *</label>
              <input
                type="email"
                value={formData.email}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                className="input"
                required
              />
            </div>

            {!editingUsuario && (
              <div className="col-span-2">
                <label className="label">Contraseña *</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  className="input"
                  required={!editingUsuario}
                  minLength={6}
                />
              </div>
            )}

            <div>
              <label className="label">Rol *</label>
              <select
                value={formData.rol}
                onChange={e => setFormData({ ...formData, rol: e.target.value })}
                className="input"
                required
              >
                <option value="operario">Operario</option>
                <option value="supervisor">Supervisor</option>
                <option value="admin">Administrador</option>
              </select>
            </div>

            <div>
              <label className="label">Línea Asignada</label>
              <select
                value={formData.linea_asignada}
                onChange={e => setFormData({ ...formData, linea_asignada: e.target.value })}
                className="input"
              >
                <option value="">Sin asignar</option>
                {lineas.map(l => (
                  <option key={l.id} value={l.id}>{l.nombre}</option>
                ))}
              </select>
            </div>

            {editingUsuario && (
              <div className="col-span-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.activo}
                    onChange={e => setFormData({ ...formData, activo: e.target.checked })}
                    className="w-5 h-5 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-blue-500"
                  />
                  <span className="text-slate-300">Usuario activo</span>
                </label>
              </div>
            )}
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
              {editingUsuario ? 'Actualizar' : 'Crear'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Usuarios;

