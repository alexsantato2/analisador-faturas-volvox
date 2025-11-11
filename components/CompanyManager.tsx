import React, { useState } from 'react';
import { Company } from '../types';
import { TrashIcon, EditIcon, SaveIcon, CloseIcon } from './Icons';

interface CompanyManagerProps {
  companies: Company[];
  currentCompanyId: string;
  onAddCompany: (name: string) => void;
  onUpdateCompany: (id: string, name: string) => void;
  onDeleteCompany: (id: string) => void;
}

export const CompanyManager: React.FC<CompanyManagerProps> = ({
  companies,
  currentCompanyId,
  onAddCompany,
  onUpdateCompany,
  onDeleteCompany
}) => {
  const [newCompanyName, setNewCompanyName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);

  const handleAdd = () => {
    if (newCompanyName.trim()) {
      onAddCompany(newCompanyName.trim());
      setNewCompanyName('');
    }
  };

  const handleStartEdit = (company: Company) => {
    setEditingId(company.id);
    setEditingName(company.name);
  };

  const handleSaveEdit = () => {
    if (editingId && editingName.trim()) {
      onUpdateCompany(editingId, editingName.trim());
      setEditingId(null);
      setEditingName('');
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleDelete = (company: Company) => {
    if (company.id === currentCompanyId) {
      alert('Não é possível excluir a empresa atualmente selecionada.');
      return;
    }
    setCompanyToDelete(company);
  };

  const confirmDelete = () => {
    if (companyToDelete) {
      onDeleteCompany(companyToDelete.id);
      setCompanyToDelete(null);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-4">
        Gerenciar Empresas
      </h2>
      
      <div className="flex gap-2 mb-4">
        <input 
          type="text"
          value={newCompanyName}
          onChange={(e) => setNewCompanyName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Nome da nova empresa"
          className="flex-grow bg-slate-100 dark:bg-slate-700 text-sm p-2 rounded-md border border-slate-300 dark:border-slate-600 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        />
        <button 
          onClick={handleAdd} 
          className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-md hover:bg-indigo-700 text-sm"
        >
          Adicionar
        </button>
      </div>

      <div className="bg-white dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
        <ul className="space-y-2 max-h-80 overflow-y-auto pr-2">
          {companies.map(company => (
            <li 
              key={company.id} 
              className={`flex items-center justify-between p-3 rounded-md ${
                company.id === currentCompanyId 
                  ? 'bg-indigo-100 dark:bg-indigo-900/30 border-2 border-indigo-500' 
                  : 'bg-slate-50 dark:bg-slate-700/50'
              }`}
            >
              {editingId === company.id ? (
                <div className="flex-grow flex items-center gap-2">
                  <input 
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit()}
                    className="flex-grow bg-white dark:bg-slate-600 text-sm p-2 rounded-md border border-slate-300 dark:border-slate-500 focus:ring-2 focus:ring-indigo-500"
                    autoFocus
                  />
                  <button 
                    onClick={handleSaveEdit} 
                    className="text-green-600 hover:text-green-700 dark:text-green-400 dark:hover:text-green-300"
                    aria-label="Salvar"
                  >
                    <SaveIcon className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={handleCancelEdit} 
                    className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                    aria-label="Cancelar"
                  >
                    <CloseIcon className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex-grow">
                    <span className="text-slate-700 dark:text-slate-300 text-sm font-medium">
                      {company.name}
                    </span>
                    {company.id === currentCompanyId && (
                      <span className="ml-2 text-xs bg-indigo-600 text-white px-2 py-0.5 rounded-full">
                        Atual
                      </span>
                    )}
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Criada em {new Date(company.createdAt).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => handleStartEdit(company)} 
                      className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                      aria-label="Editar"
                    >
                      <EditIcon className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => handleDelete(company)} 
                      className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                      aria-label="Excluir"
                      disabled={company.id === currentCompanyId}
                    >
                      <TrashIcon className="w-5 h-5" />
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
          {companies.length === 0 && (
            <li className="text-center text-slate-500 text-sm py-4">
              Nenhuma empresa cadastrada.
            </li>
          )}
        </ul>
      </div>

      {/* Modal de confirmação de exclusão */}
      {companyToDelete && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" 
          onClick={() => setCompanyToDelete(null)}
        >
          <div 
            className="relative bg-white dark:bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md m-4"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-lg font-medium leading-6 text-slate-900 dark:text-slate-100">
              Confirmar Exclusão
            </h3>
            <div className="mt-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Você tem certeza que deseja excluir a empresa "{companyToDelete.name}"? 
                Todos os dados associados a ela (histórico, configurações) serão mantidos, 
                mas você não poderá mais acessá-los através desta empresa.
              </p>
            </div>
            <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse">
              <button 
                type="button" 
                onClick={confirmDelete} 
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 sm:ml-3 sm:w-auto sm:text-sm"
              >
                Excluir
              </button>
              <button 
                type="button" 
                onClick={() => setCompanyToDelete(null)} 
                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-slate-600 shadow-sm px-4 py-2 bg-white dark:bg-slate-700 text-base font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-600 sm:mt-0 sm:w-auto sm:text-sm"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
