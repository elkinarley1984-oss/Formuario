import { useState } from 'react';
import { ChevronUpIcon, ChevronDownIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from './LoadingSpinner';

const DataTable = ({ 
  columns, 
  data, 
  isLoading = false, 
  searchable = true,
  searchPlaceholder = 'Buscar...',
  emptyMessage = 'No hay datos disponibles',
  actions = null
}) => {
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  // Filtrar datos
  const filteredData = data.filter(row => {
    if (!search) return true;
    return columns.some(col => {
      const value = row[col.key];
      return value?.toString().toLowerCase().includes(search.toLowerCase());
    });
  });

  // Ordenar datos
  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig.key) return 0;
    
    const aVal = a[sortConfig.key];
    const bVal = b[sortConfig.key];
    
    if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  return (
    <div className="space-y-4">
      {/* Search and actions */}
      {(searchable || actions) && (
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          {searchable && (
            <div className="relative flex-1 max-w-xs">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="input pl-10"
              />
            </div>
          )}
          {actions && <div className="flex gap-2">{actions}</div>}
        </div>
      )}

      {/* Table */}
      <div className="table-container">
        {isLoading ? (
          <div className="py-12">
            <LoadingSpinner text="Cargando datos..." />
          </div>
        ) : sortedData.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            {emptyMessage}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                {columns.map(col => (
                  <th 
                    key={col.key}
                    onClick={() => col.sortable !== false && handleSort(col.key)}
                    className={col.sortable !== false ? 'cursor-pointer hover:bg-slate-700/30' : ''}
                  >
                    <div className="flex items-center gap-2">
                      {col.label}
                      {col.sortable !== false && sortConfig.key === col.key && (
                        sortConfig.direction === 'asc' 
                          ? <ChevronUpIcon className="w-4 h-4" />
                          : <ChevronDownIcon className="w-4 h-4" />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedData.map((row, idx) => (
                <tr key={row.id || idx}>
                  {columns.map(col => (
                    <td key={col.key}>
                      {col.render ? col.render(row[col.key], row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Results count */}
      {!isLoading && sortedData.length > 0 && (
        <p className="text-sm text-slate-400">
          Mostrando {sortedData.length} de {data.length} registros
        </p>
      )}
    </div>
  );
};

export default DataTable;

