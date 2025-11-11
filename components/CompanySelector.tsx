import React from 'react';
import { Company } from '../types';
import { AnalyzerIcon } from './Icons';

interface CompanySelectorProps {
  companies: Company[];
  onSelectCompany: (companyId: string) => void;
}

export const CompanySelector: React.FC<CompanySelectorProps> = ({ 
  companies, 
  onSelectCompany
}) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-10">
          <div className="flex justify-center mb-4">
            <AnalyzerIcon className="w-20 h-20 text-indigo-600 dark:text-indigo-400" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 mb-4">
            Analisador de Faturas
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400">
            Selecione uma empresa para começar
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-6">
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200 mb-4">
              Suas Empresas
            </h2>
            
            {companies.length > 0 ? (
              <div className="space-y-2 mb-6">
                {companies.map(company => (
                  <button
                    key={company.id}
                    onClick={() => onSelectCompany(company.id)}
                    className="w-full text-left p-4 rounded-lg border-2 border-slate-200 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all duration-200 group"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                          {company.name}
                        </h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          Criada em {new Date(company.createdAt).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <svg className="w-6 h-6 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 mb-6">
                <p className="text-slate-500 dark:text-slate-400">
                  Nenhuma empresa cadastrada
                </p>
              </div>
            )}

            <div className="text-center py-4">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Para adicionar uma nova empresa, acesse <strong>Configurações &gt; Empresas</strong>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
