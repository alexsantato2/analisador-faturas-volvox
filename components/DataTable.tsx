import React from 'react';
import { Transaction } from '../types';

interface DataTableProps {
  transactions: Transaction[];
}

export const DataTable: React.FC<DataTableProps> = ({ transactions }) => {
  if (transactions.length === 0) {
    return (
      <div className="mt-8 text-center text-slate-500 dark:text-slate-400">
        <p>Nenhuma transação para exibir. Faça o upload de uma fatura para começar.</p>
      </div>
    );
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  return (
    <div className="mt-10 flow-root">
      <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
        <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
          <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
            <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-slate-800">
                <tr>
                  <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 dark:text-white sm:pl-6">Data da Compra</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">Descrição</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">Fornecedor</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">Data de Vencimento</th>
                  <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900 dark:text-white">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800 bg-white dark:bg-slate-900">
                {transactions.map((transaction, index) => (
                  <tr key={index}>
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 dark:text-slate-200 sm:pl-6 align-top">{transaction.data_competencia}</td>
                    <td className="px-3 py-4 text-sm text-gray-500 dark:text-slate-400 align-top">
                        <div>
                            <div className="font-medium text-slate-800 dark:text-slate-200">{transaction.descricao}</div>
                            {(transaction.categoria || transaction.centro_custo) && (
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                    {transaction.categoria && (
                                        <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300">
                                            {transaction.categoria}
                                        </span>
                                    )}
                                    {transaction.centro_custo && (
                                        <span className="inline-flex items-center rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-900/50 dark:text-teal-300">
                                            {transaction.centro_custo}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-slate-400 align-top">
                        {transaction.fornecedor ? (
                            <span className="font-medium text-slate-700 dark:text-slate-300">{transaction.fornecedor}</span>
                        ) : (
                            <span className="text-slate-400 dark:text-slate-500">N/A</span>
                        )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-slate-400 align-top">{transaction.data_vencimento}</td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-right font-medium text-red-600 dark:text-red-400 align-top">{formatCurrency(transaction.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};