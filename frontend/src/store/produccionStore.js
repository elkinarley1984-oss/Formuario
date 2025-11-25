import { create } from 'zustand';
import api from '../services/api';

export const useProduccionStore = create((set, get) => ({
  producciones: [],
  produccionActiva: null,
  lineas: [],
  operarios: [],
  productos: [],
  lotes: [],
  motivosParada: [],
  isLoading: false,
  error: null,

  // Fetch producciones
  fetchProducciones: async (filters = {}) => {
    set({ isLoading: true });
    try {
      const params = new URLSearchParams(filters).toString();
      const response = await api.get(`/produccion?${params}`);
      set({ producciones: response.data.data, isLoading: false });
    } catch (error) {
      set({ error: error.message, isLoading: false });
    }
  },

  // Fetch líneas
  fetchLineas: async () => {
    try {
      const response = await api.get('/lineas');
      set({ lineas: response.data.data });
    } catch (error) {
      console.error('Error fetching líneas:', error);
    }
  },

  // Fetch operarios
  fetchOperarios: async () => {
    try {
      const response = await api.get('/operarios?activo=true');
      set({ operarios: response.data.data });
    } catch (error) {
      console.error('Error fetching operarios:', error);
    }
  },

  // Fetch productos
  fetchProductos: async () => {
    try {
      const response = await api.get('/productos?activo=true');
      set({ productos: response.data.data });
    } catch (error) {
      console.error('Error fetching productos:', error);
    }
  },

  // Fetch lotes
  fetchLotes: async (productoId = null) => {
    try {
      const url = productoId ? `/lotes?producto_id=${productoId}` : '/lotes';
      const response = await api.get(url);
      set({ lotes: response.data.data });
    } catch (error) {
      console.error('Error fetching lotes:', error);
    }
  },

  // Fetch motivos de parada
  fetchMotivosParada: async () => {
    try {
      const response = await api.get('/paradas/motivos');
      set({ motivosParada: response.data.data });
    } catch (error) {
      console.error('Error fetching motivos:', error);
    }
  },

  // Obtener estado de línea
  fetchEstadoLinea: async (lineaId) => {
    try {
      const response = await api.get(`/lineas/${lineaId}/estado-actual`);
      return response.data.data;
    } catch (error) {
      console.error('Error fetching estado línea:', error);
      return null;
    }
  },

  // Crear producción
  crearProduccion: async (data) => {
    try {
      const response = await api.post('/produccion', data);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Error creando producción' };
    }
  },

  // Iniciar producción
  iniciarProduccion: async (id) => {
    try {
      await api.post(`/produccion/${id}/iniciar`);
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Error iniciando producción' };
    }
  },

  // Pausar producción
  pausarProduccion: async (id, motivoId, observaciones = '') => {
    try {
      await api.post(`/produccion/${id}/pausar`, { motivo_id: motivoId, observaciones });
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Error pausando producción' };
    }
  },

  // Reanudar producción
  reanudarProduccion: async (id) => {
    try {
      await api.post(`/produccion/${id}/reanudar`);
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Error reanudando producción' };
    }
  },

  // Finalizar producción
  finalizarProduccion: async (id, cantidadProducida, cantidadDefectuosa = 0, observaciones = '') => {
    try {
      await api.post(`/produccion/${id}/finalizar`, {
        cantidad_producida: cantidadProducida,
        cantidad_defectuosa: cantidadDefectuosa,
        observaciones
      });
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Error finalizando producción' };
    }
  },

  // Actualizar cantidad
  actualizarCantidad: async (id, cantidadProducida, cantidadDefectuosa = 0) => {
    try {
      await api.put(`/produccion/${id}/cantidad`, {
        cantidad_producida: cantidadProducida,
        cantidad_defectuosa: cantidadDefectuosa
      });
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Error actualizando cantidad' };
    }
  },

  // Buscar producto por código
  buscarProductoPorCodigo: async (codigo) => {
    try {
      const response = await api.get(`/productos/codigo/${codigo}`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, message: 'Producto no encontrado' };
    }
  },

  // Set producción activa
  setProduccionActiva: (produccion) => set({ produccionActiva: produccion }),

  // Clear error
  clearError: () => set({ error: null })
}));

