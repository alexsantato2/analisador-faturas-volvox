export interface Company {
  id: string;
  name: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  runId: number;
  empresa_id: string;
  data_competencia: string;
  descricao: string;
  descricao_original: string; // O novo campo imutável
  fornecedor: string;
  valor: number;
  data_vencimento: string;
  observacao?: string;
  categoria: string;
  centro_custo: string;
}

export interface InvoiceHistoryItem {
  runId: number;
  empresa_id: string;
  fileName: string;
  importDate: string;
  transactions: Transaction[];
}

export interface AppSettings {
    empresa_id: string;
    suppliers: string[];
    categories: string[];
    costCenters: string[];
}
