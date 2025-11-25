import { useState, useRef } from 'react';
import { ArrowUpTrayIcon, DocumentTextIcon, XMarkIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../services/api';
import LoadingSpinner from './LoadingSpinner';

const CSVImport = ({ type, onSuccess, onClose }) => {
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.csv')) {
        toast.error('Solo se permiten archivos CSV');
        return;
      }
      setFile(selectedFile);
      setResult(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error('Selecciona un archivo CSV');
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post(`/import/${type}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setResult(response.data.data);
      toast.success(response.data.message);
      
      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al importar archivo');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownloadTemplate = () => {
    window.open(`${api.defaults.baseURL}/import/template/${type}`, '_blank');
  };

  const typeLabels = {
    operarios: 'Operarios',
    productos: 'Productos'
  };

  return (
    <div className="space-y-6">
      {/* Instrucciones */}
      <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4">
        <h4 className="text-sm font-medium text-blue-400 mb-2">Instrucciones</h4>
        <ul className="text-sm text-slate-300 space-y-1 list-disc list-inside">
          <li>El archivo debe estar en formato CSV</li>
          <li>La primera fila debe contener los encabezados</li>
          {type === 'operarios' && (
            <li>Columnas requeridas: cedula, nombre, apellido, cargo (opcional)</li>
          )}
          {type === 'productos' && (
            <li>Columnas requeridas: codigo, nombre, presentacion (opcional), marca (opcional)</li>
          )}
          <li>Los registros existentes serán actualizados</li>
        </ul>
      </div>

      {/* Descargar plantilla */}
      <button
        onClick={handleDownloadTemplate}
        className="btn btn-secondary w-full"
      >
        <DocumentTextIcon className="w-5 h-5" />
        Descargar plantilla de {typeLabels[type]}
      </button>

      {/* Área de carga */}
      <div
        onClick={() => fileInputRef.current?.click()}
        className={`
          border-2 border-dashed rounded-xl p-8 text-center cursor-pointer
          transition-all duration-200
          ${file 
            ? 'border-emerald-500/50 bg-emerald-500/10' 
            : 'border-slate-600 hover:border-blue-500/50 hover:bg-slate-800/50'
          }
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          className="hidden"
        />
        
        {file ? (
          <div className="flex items-center justify-center gap-3">
            <DocumentTextIcon className="w-8 h-8 text-emerald-400" />
            <div className="text-left">
              <p className="text-sm font-medium text-white">{file.name}</p>
              <p className="text-xs text-slate-400">
                {(file.size / 1024).toFixed(2)} KB
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFile(null);
                setResult(null);
              }}
              className="p-1 hover:bg-slate-700 rounded-lg"
            >
              <XMarkIcon className="w-5 h-5 text-slate-400" />
            </button>
          </div>
        ) : (
          <>
            <ArrowUpTrayIcon className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="text-sm text-slate-300">
              Haz clic para seleccionar o arrastra un archivo CSV
            </p>
          </>
        )}
      </div>

      {/* Resultados */}
      {result && (
        <div className="bg-slate-800/50 rounded-xl p-4 space-y-3">
          <h4 className="font-medium text-white">Resultado de la importación</h4>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-2xl font-bold text-white">{result.total}</p>
              <p className="text-xs text-slate-400">Total</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-400">{result.insertados}</p>
              <p className="text-xs text-slate-400">Insertados</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-400">{result.actualizados}</p>
              <p className="text-xs text-slate-400">Actualizados</p>
            </div>
          </div>
          
          {result.errores > 0 && (
            <div className="mt-4 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
              <p className="text-sm text-red-400 font-medium mb-2">
                {result.errores} errores encontrados
              </p>
              <ul className="text-xs text-slate-300 space-y-1">
                {result.detalleErrores?.map((err, idx) => (
                  <li key={idx}>Fila {err.fila}: {err.error}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Botones */}
      <div className="flex gap-3">
        <button
          onClick={onClose}
          className="btn btn-secondary flex-1"
          disabled={isUploading}
        >
          Cancelar
        </button>
        <button
          onClick={handleUpload}
          disabled={!file || isUploading}
          className="btn btn-primary flex-1"
        >
          {isUploading ? (
            <LoadingSpinner size="sm" />
          ) : (
            <>
              <ArrowUpTrayIcon className="w-5 h-5" />
              Importar
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default CSVImport;

