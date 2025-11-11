import { InvoiceHistoryItem, Transaction } from '../types';
import { apiClient } from './apiClient';

export const getHistory = async (empresa_id?: string): Promise<InvoiceHistoryItem[]> => {
  try {
    const endpoint = empresa_id ? `/history?empresa_id=${empresa_id}` : '/history';
    return await apiClient.get<InvoiceHistoryItem[]>(endpoint);
  } catch (error) {
    console.error('Error fetching history:', error);
    return [];
  }
};

export const addHistoryItem = async (newItemData: { 
    empresa_id: string;
    fileName: string; 
    importDate: string; 
    transactions: Omit<Transaction, 'runId' | 'empresa_id'>[] 
}): Promise<InvoiceHistoryItem[]> => {
  try {
    await apiClient.post('/history', newItemData);
    return await getHistory(newItemData.empresa_id);
  } catch (error) {
    console.error('Error adding history item:', error);
    return await getHistory(newItemData.empresa_id);
  }
};

export const updateTransaction = async (runId: number, updatedTx: Transaction): Promise<InvoiceHistoryItem[]> => {
  try {
    await apiClient.put(`/history/${runId}/transaction`, updatedTx);
    return await getHistory(updatedTx.empresa_id);
  } catch (error) {
    console.error('Error updating transaction:', error);
    return await getHistory(updatedTx.empresa_id);
  }
};

export const updateTransactionsBatch = async (
  runId: number,
  transactionIds: string[],
  updates: Partial<Omit<Transaction, 'id' | 'runId' | 'empresa_id'>>,
  empresa_id: string
): Promise<InvoiceHistoryItem[]> => {
  try {
    await apiClient.put(`/history/${runId}/transactions/batch`, {
      transactionIds,
      updates
    });
    return await getHistory(empresa_id);
  } catch (error) {
    console.error('Error updating transactions batch:', error);
    return await getHistory(empresa_id);
  }
};

export const deleteTransaction = async (runId: number, transactionId: string, empresa_id: string): Promise<InvoiceHistoryItem[]> => {
  try {
    await apiClient.delete(`/history/${runId}/transaction/${transactionId}`);
    return await getHistory(empresa_id);
  } catch (error) {
    console.error('Error deleting transaction:', error);
    return await getHistory(empresa_id);
  }
};

export const deleteHistoryRun = async (runId: number, empresa_id: string): Promise<InvoiceHistoryItem[]> => {
  try {
    await apiClient.delete(`/history/${runId}`);
    return await getHistory(empresa_id);
  } catch (error) {
    console.error('Error deleting history run:', error);
    return await getHistory(empresa_id);
  }
};
