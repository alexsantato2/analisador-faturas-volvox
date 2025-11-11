import React, { useState, useEffect, useMemo } from 'react';
import { Transaction, InvoiceHistoryItem, AppSettings, Company } from './types';
import { analyzeInvoice, enrichTransactions } from './services/geminiService';
import { getHistory, addHistoryItem, updateTransaction, deleteTransaction, deleteHistoryRun, updateTransactionsBatch } from './services/historyService';
import { getSettings, saveSettings, addItemToSettings, addMultipleItemsToSettings } from './services/settingsService';
import { getPasswords, addPassword } from './services/passwordService';
import { getCompanies, getSelectedCompany, setSelectedCompany, addCompany, updateCompany, deleteCompany } from './services/companyService';
import { login, logout, isAuthenticated } from './services/authService';
import { Login } from './components/Login';
import { FileUpload } from './components/FileUpload';
import { DataTable } from './components/DataTable';
import { Combobox } from './components/Combobox';
import { CompanySelector } from './components/CompanySelector';
import { CompanyManager } from './components/CompanyManager';
import { WandIcon, HistoryIcon, EditIcon, TrashIcon, CloseIcon, CheckCircleIcon, AnalyzerIcon, SaveIcon, RetryIcon, ChevronLeftIcon, BatchIcon, ExportIcon, SettingsIcon, SunIcon, MoonIcon } from './components/Icons';

// Helper component for View Modal
const DetailItem = ({ label, value, isCode = false }: { label: string; value: string | number | undefined; isCode?: boolean }) => (
  <div>
    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{label}</p>
    <p className={`text-base text-slate-800 dark:text-slate-200 ${isCode ? 'font-mono bg-slate-100 dark:bg-slate-700 p-1 rounded-md' : ''}`}>{value || 'N/A'}</p>
  </div>
);

// Helper component for Settings Page
const SettingsSection = ({ 
    title, 
    list, 
    newItem, 
    onNewItemChange,
    onAddItem, 
    onRemoveItem 
}: { 
    title: string; 
    list: string[];
    newItem: string;
    onNewItemChange: (value: string) => void;
    onAddItem: () => void;
    onRemoveItem: (value: string) => void;
}) => (
    <div>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-4">{title}</h2>
        <div className="flex gap-2 mb-4">
            <input 
                type="text"
                value={newItem}
                onChange={(e) => onNewItemChange(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && onAddItem()}
                placeholder={`Adicionar ${title.toLowerCase().slice(0,-1)}`}
                className="flex-grow bg-slate-100 dark:bg-slate-700 text-sm p-2 rounded-md border border-slate-300 dark:border-slate-600 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <button onClick={onAddItem} className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-md hover:bg-indigo-700 text-sm">Adicionar</button>
        </div>
        <div className="bg-white dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
            <ul className="space-y-2 max-h-80 overflow-y-auto pr-2">
                {list.map(item => (
                    <li key={item} className="flex justify-between items-center p-2 bg-slate-50 dark:bg-slate-700/50 rounded-md">
                        <span className="text-slate-700 dark:text-slate-300 text-sm">{item}</span>
                        <button onClick={() => onRemoveItem(item)} className="text-red-500 hover:text-red-700"><TrashIcon className="w-5 h-5"/></button>
                    </li>
                ))}
                {list.length === 0 && <li className="text-center text-slate-500 text-sm py-4">Nenhum item cadastrado.</li>}
            </ul>
        </div>
    </div>
);


function App() {
  // Auth State
  const [isLoggedIn, setIsLoggedIn] = useState(isAuthenticated());
  const [loginError, setLoginError] = useState(false);

  // Company State
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompany, setSelectedCompanyState] = useState<Company | null>(null);
  const [showCompanySelector, setShowCompanySelector] = useState(true);

  const [view, setView] = useState<'analyzer' | 'history' | 'settings'>('analyzer');
  
  // Analyzer State
  const [file, setFile] = useState<File | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('Analisando sua fatura...');

  // Password State
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [savedPasswords, setSavedPasswords] = useState<string[]>([]);
  const [passwordAttemptFailed, setPasswordAttemptFailed] = useState(false);

  // History State
  const [history, setHistory] = useState<InvoiceHistoryItem[]>([]);
  const [historyView, setHistoryView] = useState<'list' | 'detail'>('list');
  const [selectedRun, setSelectedRun] = useState<InvoiceHistoryItem | null>(null);
  const [runToDelete, setRunToDelete] = useState<InvoiceHistoryItem | null>(null);
  const [transactionToDelete, setTransactionToDelete] = useState<Transaction | null>(null);
  const [transactionToEdit, setTransactionToEdit] = useState<Transaction | null>(null);
  const [transactionToView, setTransactionToView] = useState<Transaction | null>(null);
  const [selectedTransactionIds, setSelectedTransactionIds] = useState<string[]>([]);
  const [filters, setFilters] = useState({
    data_competencia: '',
    descricao: '',
    fornecedor: '',
  });
  
  // Batch Edit State
  const [isBatchEditModalOpen, setIsBatchEditModalOpen] = useState(false);
  const [batchEditData, setBatchEditData] = useState<Partial<Record<keyof Transaction, string>>>({});

  // Settings State
  const [appSettings, setAppSettings] = useState<AppSettings>({ empresa_id: '', suppliers: [], categories: [], costCenters: [] });
  const [settingsNewItem, setSettingsNewItem] = useState<{ suppliers: string; categories: string; costCenters: string }>({ suppliers: '', categories: '', costCenters: '' });
  const [activeSettingsTab, setActiveSettingsTab] = useState<keyof AppSettings>('suppliers');

  // UI State
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(() => {
    // Verificar se há uma preferência salva no localStorage
    const saved = localStorage.getItem('theme');
    if (saved) {
      return saved === 'dark';
    }
    // Se não houver preferência salva, usar a preferência do sistema
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Carregar empresas ao iniciar - SEMPRE mostra a tela de seleção
  useEffect(() => {
    const loadCompanies = async () => {
      const loadedCompanies = await getCompanies();
      setCompanies(loadedCompanies);
    };
    loadCompanies();
  }, []);

  // Função para carregar dados da empresa selecionada
  const loadCompanyData = async (empresaId: string) => {
    setHistory(await getHistory(empresaId));
    setAppSettings(await getSettings(empresaId));
    setSavedPasswords(await getPasswords());
  };

  // Monitorar mudanças no tema e aplicar no DOM
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  // Função para alternar o tema
  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
  };
  
  const exportToCSV = (transactionsToExport: Transaction[], filename: string) => {
    const header = [ "Data da Compra", "Descrição", "Descrição Original", "Fornecedor", "Categoria", "Centro de Custo", "Data de Vencimento", "Valor", "Observação" ];
    const escapeField = (field: string | number | undefined): string => {
      const str = String(field === undefined || field === null ? '' : field);
      const escapedStr = str.replace(/"/g, '""');
      if (escapedStr.includes(';') || escapedStr.includes('\n') || escapedStr.includes('"')) {
        return `"${escapedStr}"`;
      }
      return escapedStr;
    };
    const csvRows = transactionsToExport.map(tx => [
        escapeField(tx.data_competencia),
        escapeField(tx.descricao),
        escapeField(tx.descricao_original),
        escapeField(tx.fornecedor),
        escapeField(tx.categoria),
        escapeField(tx.centro_custo),
        escapeField(tx.data_vencimento),
        String(tx.valor).replace('.', ','),
        escapeField(tx.observacao)
      ].join(';'));
    const csvString = [header.join(';'), ...csvRows].join('\n');
    const blob = new Blob([`\uFEFF${csvString}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportAndLearn = async (transactionsToExport: Transaction[], filename: string) => {
    if (!selectedCompany) return;
    
    // Auto-learn: extract suppliers and save to settings
    const suppliersFromExport = transactionsToExport
        .map(tx => tx.fornecedor)
        .filter(Boolean); // Filter out empty or null suppliers
    
    if (suppliersFromExport.length > 0) {
        const updatedSettings = await addMultipleItemsToSettings(selectedCompany.id, 'suppliers', suppliersFromExport);
        setAppSettings(updatedSettings);
        setSuccessMessage('Fornecedores salvos nas configurações!');
        setShowSuccessToast(true);
        setTimeout(() => setShowSuccessToast(false), 2000);
    }

    exportToCSV(transactionsToExport, filename);
  };
  
  const runAnalysis = async (currentFile: File, password?: string): Promise<void> => {
    if (!selectedCompany) {
      throw new Error("Nenhuma empresa selecionada.");
    }
    
    const rawResult = await analyzeInvoice(currentFile, password);
    if (rawResult.length === 0) {
        throw new Error("Nenhuma transação encontrada na fatura. Tente um arquivo diferente.");
    }
    // Prepara as transações para enriquecimento
    const transactionsToEnrich = rawResult.map(tx => ({
        ...tx,
        descricao_original: tx.descricao,
        fornecedor: '', 
        categoria: '',
        centro_custo: ''
    }));

    setLoadingMessage('Enriquecendo dados com IA...');
    const enrichedResult = await enrichTransactions(
        transactionsToEnrich, 
        history, 
        appSettings.categories, 
        appSettings.costCenters
    );
    
    const transactionsWithIds = enrichedResult.map(tx => ({ ...tx, id: crypto.randomUUID() }));

    const newHistoryItemData = { 
      empresa_id: selectedCompany.id,
      fileName: currentFile.name, 
      importDate: new Date().toISOString(), 
      transactions: transactionsWithIds 
    };
    await addHistoryItem(newHistoryItemData);
    setHistory(await getHistory(selectedCompany.id));
    setTransactions((await getHistory(selectedCompany.id))[0]?.transactions || []);
    setSuccessMessage('Fatura analisada e salva no histórico!');
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 3000);
  };

  const handleAnalyze = async () => {
    if (!file) {
      setError("Por favor, selecione um arquivo primeiro.");
      return;
    }
    setIsLoading(true);
    setError(null);
    setTransactions([]);
    setLoadingMessage('Analisando sua fatura...');

    try {
        await runAnalysis(file);
    } catch (err: any) {
        if (err.message === 'PasswordRequired') {
            setLoadingMessage('PDF protegido. Tentando senhas salvas...');
            let passwordFound = false;
            for (const pw of savedPasswords) {
                try {
                    await runAnalysis(file, pw);
                    passwordFound = true;
                    break;
                } catch (e) {
                    // Ignore password errors, continue trying
                }
            }
            if (!passwordFound) {
                setIsPasswordModalOpen(true);
            }
        } else {
            setError(err.message || "Ocorreu um erro desconhecido.");
        }
    } finally {
        setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async () => {
    if (!file || !passwordInput) return;

    setIsPasswordModalOpen(false);
    setIsLoading(true);
    setError(null);
    setLoadingMessage('Tentando com a nova senha...');
    setPasswordAttemptFailed(false);

    try {
        await runAnalysis(file, passwordInput);
        const newPasswords = await addPassword(passwordInput);
        setSavedPasswords(newPasswords);
    } catch (err: any) {
        if (err.message === 'PasswordRequired') {
            setPasswordAttemptFailed(true);
            setIsPasswordModalOpen(true); // Re-open modal on failure
        } else {
            setError(err.message || "Ocorreu um erro desconhecido.");
        }
    } finally {
        setPasswordInput('');
        setIsLoading(false);
    }
  };
  
  const handleReturnToHistoryList = () => {
    setSelectedRun(null);
    setHistoryView('list');
    setSelectedTransactionIds([]);
    setFilters({ data_competencia: '', descricao: '', fornecedor: '' });
  };

  const handleConfirmDeleteTransaction = async () => {
    if (transactionToDelete && selectedCompany) {
      await deleteTransaction(transactionToDelete.runId, transactionToDelete.id, selectedCompany.id);
      const updatedHistory = await getHistory(selectedCompany.id);
      setHistory(updatedHistory);
      setSelectedRun(updatedHistory.find(run => run.runId === transactionToDelete.runId) || null);
      setTransactionToDelete(null);
      setSuccessMessage('Transação excluída com sucesso!');
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 3000);
    }
  };

  const handleConfirmDeleteRun = async () => {
    if (runToDelete && selectedCompany) {
      await deleteHistoryRun(runToDelete.runId, selectedCompany.id);
      const updatedHistory = await getHistory(selectedCompany.id);
      setHistory(updatedHistory);
      setRunToDelete(null);
      setSuccessMessage('Análise excluída com sucesso!');
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 3000);
    }
  };

  const handleSaveEdit = async () => {
    if (transactionToEdit && selectedCompany) {
      let settings = appSettings;
      if (transactionToEdit.fornecedor) settings = await addItemToSettings(selectedCompany.id, 'suppliers', transactionToEdit.fornecedor);
      if (transactionToEdit.categoria) settings = await addItemToSettings(selectedCompany.id, 'categories', transactionToEdit.categoria);
      if (transactionToEdit.centro_custo) settings = await addItemToSettings(selectedCompany.id, 'costCenters', transactionToEdit.centro_custo);
      setAppSettings(settings);
      
      await updateTransaction(transactionToEdit.runId, transactionToEdit);
      const updatedHistory = await getHistory(selectedCompany.id);
      setHistory(updatedHistory);
      setSelectedRun(updatedHistory.find(run => run.runId === transactionToEdit.runId) || null);
      setTransactionToEdit(null);
      setSuccessMessage('Alterações salvas com sucesso!');
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 3000);
    }
  };
  
  const handleTransactionChange = (field: keyof Transaction, value: string | number) => {
    if (transactionToEdit) {
        // Impede a edição do campo 'descricao_original'
        if (field === 'descricao_original') return;
        setTransactionToEdit(prev => prev ? { ...prev, [field]: field === 'valor' ? Number(value) : value } : null);
    }
  };

  const handleSelectTransaction = (id: string) => {
    setSelectedTransactionIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };
  
  const filteredTransactions = useMemo(() => {
    if (!selectedRun) return [];
    return selectedRun.transactions.filter(tx => 
        tx.data_competencia.toLowerCase().includes(filters.data_competencia.toLowerCase()) &&
        tx.descricao.toLowerCase().includes(filters.descricao.toLowerCase()) &&
        (tx.fornecedor || '').toLowerCase().includes(filters.fornecedor.toLowerCase())
    );
  }, [selectedRun, filters]);

  const handleSelectAllTransactions = () => {
    const filteredIds = filteredTransactions.map(tx => tx.id);
    const allFilteredSelected = filteredIds.length > 0 && filteredIds.every(id => selectedTransactionIds.includes(id));
    if (allFilteredSelected) {
      setSelectedTransactionIds(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      setSelectedTransactionIds(prev => [...new Set([...prev, ...filteredIds])]);
    }
  };

  const handleBatchEditChange = (field: keyof Transaction, value: string) => {
    setBatchEditData(prev => ({ ...prev, [field]: value }));
  };
  
  const handleSaveBatchEdit = async () => {
    if (!selectedRun || selectedTransactionIds.length === 0 || !selectedCompany) return;

    const updatesToApply: Partial<Transaction> = {};
    for (const key in batchEditData) {
      const typedKey = key as keyof Transaction;
      const value = batchEditData[typedKey];
      if (value === undefined || String(value).trim() === '') continue;
      // Impede a alteração em lote de campos imutáveis
      if (typedKey === 'id' || typedKey === 'runId' || typedKey === 'descricao_original' || typedKey === 'empresa_id') continue;
      if (typedKey === 'valor') {
        const numericValue = Number(String(value).replace(',', '.'));
        if (!isNaN(numericValue)) updatesToApply.valor = numericValue;
      } else {
        updatesToApply[typedKey] = value as any;
      }
    }

    if (Object.keys(updatesToApply).length > 0) {
        let settings = appSettings;
        if (updatesToApply.fornecedor) settings = await addItemToSettings(selectedCompany.id, 'suppliers', updatesToApply.fornecedor);
        if (updatesToApply.categoria) settings = await addItemToSettings(selectedCompany.id, 'categories', updatesToApply.categoria);
        if (updatesToApply.centro_custo) settings = await addItemToSettings(selectedCompany.id, 'costCenters', updatesToApply.centro_custo);
        setAppSettings(settings);

        const updatedHistory = await updateTransactionsBatch(selectedRun.runId, selectedTransactionIds, updatesToApply, selectedCompany.id);
        setHistory(await getHistory(selectedCompany.id));
        setSelectedRun(updatedHistory.find(run => run.runId === selectedRun.runId) || null);
        setSuccessMessage(`${selectedTransactionIds.length} transações atualizadas!`);
        setShowSuccessToast(true);
        setTimeout(() => setShowSuccessToast(false), 3000);
    }

    setIsBatchEditModalOpen(false);
    setBatchEditData({});
    setSelectedTransactionIds([]);
  };

  const handleFilterChange = (field: keyof typeof filters, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const handleEnterEditMode = () => {
    if (transactionToView) {
      setTransactionToEdit(transactionToView);
      setTransactionToView(null);
    }
  };

  const handleAddSettingsItem = async (key: keyof AppSettings) => {
    if (!selectedCompany) return;
    if (key === 'empresa_id') return; // Ignorar se tentar adicionar empresa_id
    
    const value = settingsNewItem[key as keyof typeof settingsNewItem];
    if (value && value.trim() !== '') {
        const updatedSettings = await addItemToSettings(selectedCompany.id, key, value);
        setAppSettings(updatedSettings);
        setSettingsNewItem(prev => ({ ...prev, [key]: '' }));
    }
  };
    
  const handleRemoveSettingsItem = async (key: keyof AppSettings, valueToRemove: string) => {
    if (!selectedCompany) return;
    if (key === 'empresa_id') return; // Ignorar se tentar remover empresa_id
    
    const currentSettings = await getSettings(selectedCompany.id);
    const currentList = currentSettings[key];
    
    if (Array.isArray(currentList)) {
      const updatedList = currentList.filter(item => item !== valueToRemove);
      const updatedSettings = { ...currentSettings, [key]: updatedList };
      await saveSettings(updatedSettings);
      setAppSettings(updatedSettings);
    }
  };

  // Company Handlers
  const handleSelectCompany = async (companyId: string) => {
    const company = companies.find(c => c.id === companyId);
    if (company) {
      await setSelectedCompany(companyId);
      setSelectedCompanyState(company);
      setShowCompanySelector(false);
      await loadCompanyData(company.id);
      setSuccessMessage(`Empresa "${company.name}" selecionada!`);
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 2000);
    }
  };

  const handleAddCompany = async (name: string) => {
    const updatedCompanies = await addCompany(name);
    setCompanies(updatedCompanies);
    setSuccessMessage('Empresa adicionada com sucesso!');
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 2000);
  };

  const handleUpdateCompany = async (id: string, name: string) => {
    const updatedCompanies = await updateCompany(id, name);
    setCompanies(updatedCompanies);
    if (selectedCompany?.id === id) {
      const updated = updatedCompanies.find(c => c.id === id);
      if (updated) setSelectedCompanyState(updated);
    }
    setSuccessMessage('Empresa atualizada com sucesso!');
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 2000);
  };

  const handleDeleteCompany = async (id: string) => {
    const updatedCompanies = await deleteCompany(id);
    setCompanies(updatedCompanies);
    setSuccessMessage('Empresa excluída com sucesso!');
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 2000);
  };

  const handleChangeCompany = () => {
    setShowCompanySelector(true);
  };
  
  const renderAnalyzer = () => (
    <>
      <header className="text-center mb-10">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500">
          Analisador de Faturas com IA
        </h1>
        <p className="mt-4 max-w-2xl mx-auto text-lg text-slate-600 dark:text-slate-400">
          Faça o upload de uma fatura (PNG ou PDF) e deixe a IA extrair e organizar as transações para você.
        </p>
      </header>
      <div className="bg-white dark:bg-slate-800/50 p-6 sm:p-8 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700">
        <FileUpload onFileSelect={setFile} isLoading={isLoading} />
        <div className="mt-6 flex justify-center">
          <button onClick={handleAnalyze} disabled={!file || isLoading} className="inline-flex items-center justify-center px-8 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:focus:ring-offset-slate-900 transition-all duration-300">
            {isLoading ? <><svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>Analisando...</> : <><WandIcon className="w-5 h-5 mr-2" />Analisar Fatura</>}
          </button>
        </div>
      </div>
      {error && <div className="mt-8 bg-red-100 dark:bg-red-900/50 border-l-4 border-red-500 text-red-700 dark:text-red-300 p-4 rounded-md" role="alert"><p className="font-bold">Erro</p><p>{error}</p></div>}
      
      {!isLoading && (transactions.length > 0 || error) && (
        <div className="mt-6 flex justify-center space-x-4">
            {transactions.length > 0 && <button onClick={() => handleExportAndLearn(transactions, file ? file.name.replace(/\.[^/.]+$/, "") : 'analise')} className="inline-flex items-center px-4 py-2 border border-slate-300 dark:border-slate-600 text-sm font-medium rounded-md text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"><ExportIcon className="w-4 h-4 mr-2" />Exportar CSV</button>}
            <button onClick={handleAnalyze} disabled={isLoading} className="inline-flex items-center px-6 py-2 border border-slate-300 dark:border-slate-600 text-sm font-medium rounded-md text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"><RetryIcon className="w-4 h-4 mr-2"/>Tentar Novamente</button>
        </div>
      )}
      {isLoading ? (
        <div className="mt-10 flex flex-col items-center justify-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            <p className="text-slate-600 dark:text-slate-300">{loadingMessage}</p>
        </div>
      ) : (
        <DataTable transactions={transactions} />
      )}
    </>
  );

  const renderHistory = () => (historyView === 'detail' && selectedRun) ? renderHistoryDetail(selectedRun) : renderHistoryList();

  const renderHistoryList = () => (
     <>
      <header className="text-center mb-10"><h1 className="text-4xl sm:text-5xl font-extrabold text-slate-800 dark:text-slate-200">Histórico de Faturas</h1><p className="mt-4 max-w-2xl mx-auto text-lg text-slate-600 dark:text-slate-400">Visualize, edite ou exclua suas faturas analisadas anteriormente.</p></header>
      <div className="flow-root"><div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8"><div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8"><div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
        {history.length > 0 ? <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700"><thead className="bg-gray-50 dark:bg-slate-800"><tr><th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 dark:text-white sm:pl-6">ID da Análise</th><th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">Nome do Arquivo</th><th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">Data de Importação</th><th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">Transações</th><th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6"><span className="sr-only">Ações</span></th></tr></thead><tbody className="divide-y divide-gray-200 dark:divide-gray-800 bg-white dark:bg-slate-900">
            {history.map(run => <tr key={run.runId} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer" onClick={() => { setSelectedRun(run); setHistoryView('detail'); }}><td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 dark:text-slate-200 sm:pl-6">{run.runId}</td><td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-slate-200">{run.fileName}</td><td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-slate-400">{new Date(run.importDate).toLocaleString('pt-BR')}</td><td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-slate-400">{run.transactions.length}</td><td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6"><div className="flex items-center justify-end space-x-4" onClick={e => e.stopPropagation()}><button onClick={() => { setSelectedRun(run); setHistoryView('detail'); }} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-200" aria-label={`Editar ${run.fileName}`}><EditIcon className="w-5 h-5" /></button><button onClick={() => setRunToDelete(run)} className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-200" aria-label={`Excluir ${run.fileName}`}><TrashIcon className="w-5 h-5" /></button></div></td></tr>)}
        </tbody></table> : <div className="text-center py-12 px-6 bg-white dark:bg-slate-800/50 rounded-lg"><HistoryIcon className="mx-auto h-12 w-12 text-slate-400" /><h3 className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-200">Nenhum histórico encontrado</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Comece analisando uma fatura na aba "Analisador".</p></div>}
      </div></div></div></div>
    </>
  );

  const renderHistoryDetail = (run: InvoiceHistoryItem) => (
    <>
      <header className="mb-6">
        <div className="flex justify-between items-start mb-4">
            <button onClick={handleReturnToHistoryList} className="flex items-center text-sm text-indigo-600 dark:text-indigo-400 hover:underline"><ChevronLeftIcon className="w-5 h-5 mr-1" />Voltar para o Histórico</button>
            {filteredTransactions.length > 0 && <button onClick={() => handleExportAndLearn(filteredTransactions, run.fileName.replace(/\.[^/.]+$/, ""))} className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-indigo-700 bg-indigo-100 hover:bg-indigo-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-50 dark:ring-offset-slate-900 focus:ring-indigo-500 dark:bg-indigo-900/50 dark:text-indigo-300 dark:hover:bg-indigo-900"><ExportIcon className="w-4 h-4 mr-2" />Exportar CSV</button>}
        </div>
        <div className="text-center"><h1 className="text-3xl sm:text-4xl font-extrabold text-slate-800 dark:text-slate-200">Detalhes da Fatura</h1><p className="mt-2 text-lg text-slate-600 dark:text-slate-400">Arquivo: <span className="font-medium text-slate-800 dark:text-slate-300">{run.fileName}</span></p></div>
      </header>
      <div className="relative bg-white dark:bg-slate-800/50 p-4 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700">
        <div className="mb-4 p-4 bg-slate-50 dark:bg-slate-900/30 rounded-lg border dark:border-slate-700"><div className="flex flex-col sm:flex-row sm:items-center sm:gap-4"><h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2 sm:mb-0 flex-shrink-0">Filtros:</h3><div className="flex-grow grid grid-cols-1 sm:grid-cols-12 gap-4"><input type="text" placeholder="Filtrar por data..." value={filters.data_competencia} onChange={e => handleFilterChange('data_competencia', e.target.value)} className="sm:col-span-3 h-10 px-3 text-sm rounded-md border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 shadow-sm focus:ring-indigo-500 focus:border-indigo-500"/><input type="text" placeholder="Filtrar por descrição..." value={filters.descricao} onChange={e => handleFilterChange('descricao', e.target.value)} className="sm:col-span-5 h-10 px-3 text-sm rounded-md border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 shadow-sm focus:ring-indigo-500 focus:border-indigo-500"/><input type="text" placeholder="Filtrar por fornecedor..." value={filters.fornecedor} onChange={e => handleFilterChange('fornecedor', e.target.value)} className="sm:col-span-4 h-10 px-3 text-sm rounded-md border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 shadow-sm focus:ring-indigo-500 focus:border-indigo-500"/></div><button onClick={() => setFilters({ data_competencia: '', descricao: '', fornecedor: '' })} className="mt-2 sm:mt-0 ml-auto sm:ml-4 flex-shrink-0 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">Limpar Filtros</button></div></div>
        {selectedTransactionIds.length > 0 && <div className="flex justify-center mb-4"><button onClick={() => setIsBatchEditModalOpen(true)} className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:focus:ring-offset-slate-900 transition-all duration-300"><BatchIcon className="w-5 h-5 mr-2" />Alterar {selectedTransactionIds.length} Itens em Lote</button></div>}
        <div className="flow-root"><div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8"><div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8"><div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg"><table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700"><thead className="bg-gray-50 dark:bg-slate-800"><tr><th scope="col" className="relative pl-4 pr-3 sm:pl-6 py-3.5"><input type="checkbox" className="h-5 w-5 rounded border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 dark:focus:ring-offset-slate-900 cursor-pointer" checked={filteredTransactions.length > 0 && filteredTransactions.every(tx => selectedTransactionIds.includes(tx.id))} onChange={handleSelectAllTransactions} aria-label="Selecionar todas as transações visíveis"/></th><th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 dark:text-white">Data da Compra</th><th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">Descrição</th><th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">Fornecedor</th><th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900 dark:text-white">Valor</th><th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6"><span className="sr-only">Ações</span></th></tr></thead><tbody className="divide-y divide-gray-200 dark:divide-gray-800 bg-white dark:bg-slate-900">
            {filteredTransactions.length > 0 ? filteredTransactions.map(tx => <tr key={tx.id} onClick={() => setTransactionToView(tx)} className={`${selectedTransactionIds.includes(tx.id) ? 'bg-indigo-50 dark:bg-indigo-900/20' : ''} hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer`}><td className="relative pl-4 pr-3 sm:pl-6 py-4 align-top"><div onClick={e => e.stopPropagation()} className="flex items-center"><input type="checkbox" className="h-5 w-5 rounded border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 dark:focus:ring-offset-slate-900 cursor-pointer" checked={selectedTransactionIds.includes(tx.id)} onChange={() => handleSelectTransaction(tx.id)} aria-label={`Selecionar transação ${tx.descricao}`}/></div></td><td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-slate-400 align-top">{tx.data_competencia}</td><td className="px-3 py-4 text-sm text-gray-500 dark:text-slate-400 align-top"><div><div className="font-medium text-slate-800 dark:text-slate-200">{tx.descricao}</div>{(tx.categoria || tx.centro_custo) && <div className="mt-1 flex flex-wrap items-center gap-2">{tx.categoria && <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300">{tx.categoria}</span>}{tx.centro_custo && <span className="inline-flex items-center rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-900/50 dark:text-teal-300">{tx.centro_custo}</span>}</div>}</div></td><td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-slate-400 align-top">{tx.fornecedor || 'N/A'}</td><td className="whitespace-nowrap px-3 py-4 text-sm text-right font-medium text-red-600 dark:text-red-400 align-top">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(tx.valor)}</td><td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6 align-top"><div className="flex items-center justify-end space-x-4" onClick={e => e.stopPropagation()}><button onClick={() => setTransactionToEdit(tx)} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-200" aria-label={`Editar ${tx.descricao}`}><EditIcon className="w-5 h-5" /></button><button onClick={() => setTransactionToDelete(tx)} className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-200" aria-label={`Excluir ${tx.descricao}`}><TrashIcon className="w-5 h-5" /></button></div></td></tr>) : <tr><td colSpan={6} className="text-center py-10 text-slate-500 dark:text-slate-400">Nenhuma transação encontrada com os filtros aplicados.</td></tr>}
        </tbody></table></div></div></div></div></div></>
  );
  
  const renderSettings = () => {
    const tabs: { key: keyof AppSettings | 'empresas'; label: string }[] = [
        { key: 'empresas', label: 'Empresas' },
        { key: 'suppliers', label: 'Fornecedores' },
        { key: 'categories', label: 'Categorias' },
        { key: 'costCenters', label: 'Centros de Custo' },
    ];
    
    const activeList = activeSettingsTab === 'empresas' ? [] : appSettings[activeSettingsTab];
    const activeNewItem = activeSettingsTab === 'empresas' ? '' : settingsNewItem[activeSettingsTab];

    return (
        <>
            <header className="text-center mb-10">
                <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-800 dark:text-slate-200">Configurações</h1>
                <p className="mt-4 max-w-2xl mx-auto text-lg text-slate-600 dark:text-slate-400">
                    Gerencie empresas, fornecedores, categorias e centros de custo.
                </p>
            </header>
            <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
                <nav className="md:col-span-1">
                    <div className="mb-6">
                        <button
                            onClick={toggleTheme}
                            className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 shadow-sm hover:shadow-md"
                        >
                            {isDarkMode ? (
                                <>
                                    <SunIcon className="w-5 h-5 text-amber-500" />
                                    <span>Modo Claro</span>
                                </>
                            ) : (
                                <>
                                    <MoonIcon className="w-5 h-5 text-indigo-600" />
                                    <span>Modo Escuro</span>
                                </>
                            )}
                        </button>
                    </div>
                    <ul className="space-y-2">
                        {tabs.map(tab => (
                            <li key={tab.key}>
                                <button
                                    onClick={() => setActiveSettingsTab(tab.key as any)}
                                    className={`w-full text-left px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                                        activeSettingsTab === tab.key
                                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300'
                                            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700/50'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            </li>
                        ))}
                    </ul>
                </nav>
                <main className="md:col-span-3">
                    {activeSettingsTab === 'empresas' && selectedCompany ? (
                        <CompanyManager 
                            companies={companies}
                            currentCompanyId={selectedCompany.id}
                            onAddCompany={handleAddCompany}
                            onUpdateCompany={handleUpdateCompany}
                            onDeleteCompany={handleDeleteCompany}
                        />
                    ) : activeSettingsTab !== 'empresas' ? (
                        <SettingsSection 
                            title={tabs.find(t => t.key === activeSettingsTab)?.label || ''} 
                            list={activeList as string[]}
                            newItem={activeNewItem as string}
                            onNewItemChange={(value) => setSettingsNewItem(prev => ({...prev, [activeSettingsTab]: value}))}
                            onAddItem={() => handleAddSettingsItem(activeSettingsTab as keyof AppSettings)}
                            onRemoveItem={(value) => handleRemoveSettingsItem(activeSettingsTab as keyof AppSettings, value)}
                        />
                    ) : null}
                </main>
            </div>
        </>
    );
  };

  const renderDeleteTransactionModal = () => transactionToDelete && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" aria-labelledby="modal-title" role="dialog" aria-modal="true"><div className="relative bg-white dark:bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md m-4"><h3 className="text-lg font-medium leading-6 text-slate-900 dark:text-slate-100" id="modal-title">Confirmar Exclusão</h3><div className="mt-2"><p className="text-sm text-slate-500 dark:text-slate-400">Você tem certeza que deseja excluir a transação "{transactionToDelete.descricao}"? Esta ação não pode ser desfeita.</p></div><div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse"><button type="button" onClick={handleConfirmDeleteTransaction} className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 sm:ml-3 sm:w-auto sm:text-sm">Excluir</button><button type="button" onClick={() => setTransactionToDelete(null)} className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-slate-600 shadow-sm px-4 py-2 bg-white dark:bg-slate-700 text-base font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-600 sm:mt-0 sm:w-auto sm:text-sm">Cancelar</button></div></div></div>;
  const renderDeleteRunModal = () => runToDelete && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" aria-labelledby="modal-title" role="dialog" aria-modal="true"><div className="relative bg-white dark:bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md m-4"><h3 className="text-lg font-medium leading-6 text-slate-900 dark:text-slate-100" id="modal-title">Confirmar Exclusão de Análise</h3><div className="mt-2"><p className="text-sm text-slate-500 dark:text-slate-400">Você tem certeza que deseja excluir toda a análise do arquivo "{runToDelete.fileName}"? Todas as {runToDelete.transactions.length} transações serão perdidas.</p></div><div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse"><button type="button" onClick={handleConfirmDeleteRun} className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 sm:ml-3 sm:w-auto sm:text-sm">Excluir Tudo</button><button type="button" onClick={() => setRunToDelete(null)} className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-slate-600 shadow-sm px-4 py-2 bg-white dark:bg-slate-700 text-base font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-600 sm:mt-0 sm:w-auto sm:text-sm">Cancelar</button></div></div></div>;
  const renderPasswordModal = () => isPasswordModalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 p-4" aria-labelledby="password-modal-title" role="dialog" aria-modal="true"><div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-sm" onClick={e => e.stopPropagation()}><header className="p-4 border-b border-slate-200 dark:border-slate-700"><h3 className="text-lg font-medium text-slate-900 dark:text-slate-100" id="password-modal-title">PDF Protegido por Senha</h3></header><div className="p-6"><p className="text-sm text-slate-600 dark:text-slate-400 mb-4">Este arquivo PDF precisa de uma senha para ser aberto.</p>{passwordAttemptFailed && <p className="text-sm text-red-600 dark:text-red-400 mb-4">A senha anterior estava incorreta. Por favor, tente novamente.</p>}<div><label htmlFor="pdf-password" className="text-sm font-medium text-slate-700 dark:text-slate-300">Senha do PDF</label><input id="pdf-password" type="password" value={passwordInput} onChange={e => setPasswordInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handlePasswordSubmit()} autoFocus className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div></div><footer className="flex justify-end p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 space-x-3"><button onClick={() => { setIsPasswordModalOpen(false); setPasswordAttemptFailed(false); }} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-600">Cancelar</button><button onClick={handlePasswordSubmit} className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700">Enviar Senha</button></footer></div></div>;

  const renderViewModal = () => {
    if (!transactionToView) return null;
    return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 p-4" onClick={() => setTransactionToView(null)}><div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-lg flex flex-col" onClick={e => e.stopPropagation()}><header className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700"><h3 className="text-lg font-medium text-slate-900 dark:text-slate-100">Detalhes da Transação</h3><button onClick={() => setTransactionToView(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><CloseIcon className="w-6 h-6" /></button></header><div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto"><DetailItem label="Descrição (Editável)" value={transactionToView.descricao} /><DetailItem label="Descrição Original (Imutável)" value={transactionToView.descricao_original} isCode={true} /><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><DetailItem label="Fornecedor" value={transactionToView.fornecedor} /><DetailItem label="Valor" value={new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(transactionToView.valor)} /></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><DetailItem label="Categoria" value={transactionToView.categoria} /><DetailItem label="Centro de Custo" value={transactionToView.centro_custo} /></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><DetailItem label="Data da Compra" value={transactionToView.data_competencia} /><DetailItem label="Data Vencimento" value={transactionToView.data_vencimento} /></div>{transactionToView.observacao && <DetailItem label="Observação" value={transactionToView.observacao} />}</div><footer className="flex justify-end p-4 border-t border-slate-200 dark:border-slate-700 space-x-3"><button onClick={() => setTransactionToView(null)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-600">Fechar</button><button onClick={handleEnterEditMode} className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700"><EditIcon className="w-4 h-4 mr-2"/>Editar</button></footer></div></div>;
  };

  const renderEditModal = () => transactionToEdit && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 p-4" onClick={() => setTransactionToEdit(null)}><div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-lg flex flex-col" onClick={e => e.stopPropagation()}><header className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700"><h3 className="text-lg font-medium text-slate-900 dark:text-slate-100">Editar Transação</h3><button onClick={() => setTransactionToEdit(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><CloseIcon className="w-6 h-6" /></button></header><div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto"><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Descrição Original (Imutável)</label><p className="mt-1 w-full bg-slate-200 dark:bg-slate-800 p-2 rounded text-sm text-slate-500 dark:text-slate-400 font-mono">{transactionToEdit.descricao_original}</p></div><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Descrição</label><input type="text" value={transactionToEdit.descricao} onChange={e => handleTransactionChange('descricao', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Fornecedor</label><Combobox value={transactionToEdit.fornecedor} onChange={v => handleTransactionChange('fornecedor', v)} options={appSettings.suppliers} /></div><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Valor (R$)</label><input type="number" value={transactionToEdit.valor} onChange={e => handleTransactionChange('valor', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Categoria</label><Combobox value={transactionToEdit.categoria} onChange={v => handleTransactionChange('categoria', v)} options={appSettings.categories} /></div><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Centro de Custo</label><Combobox value={transactionToEdit.centro_custo} onChange={v => handleTransactionChange('centro_custo', v)} options={appSettings.costCenters} /></div></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Data da Compra</label><input type="text" value={transactionToEdit.data_competencia} onChange={e => handleTransactionChange('data_competencia', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Data Vencimento</label><input type="text" value={transactionToEdit.data_vencimento} onChange={e => handleTransactionChange('data_vencimento', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div></div><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Observação</label><textarea value={transactionToEdit.observacao || ''} onChange={e => handleTransactionChange('observacao', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" rows={3}></textarea></div></div><footer className="flex justify-end p-4 border-t border-slate-200 dark:border-slate-700 space-x-3"><button onClick={() => setTransactionToEdit(null)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-600">Cancelar</button><button onClick={handleSaveEdit} className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700"><SaveIcon className="w-4 h-4 mr-2"/>Salvar Alterações</button></footer></div></div>;
  
  const renderBatchEditModal = () => isBatchEditModalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 p-4" onClick={() => setIsBatchEditModalOpen(false)}><div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-lg flex flex-col" onClick={e => e.stopPropagation()}><header className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700"><h3 className="text-lg font-medium text-slate-900 dark:text-slate-100">Alteração em Lote</h3><button onClick={() => setIsBatchEditModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><CloseIcon className="w-6 h-6" /></button></header><div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto"><p className="text-sm text-slate-500 dark:text-slate-400">Preencha apenas os campos que deseja alterar para os <strong>{selectedTransactionIds.length} itens selecionados</strong>. Campos deixados em branco não serão alterados.</p><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Descrição</label><input type="text" placeholder="Manter descrição atual" value={batchEditData.descricao || ''} onChange={e => handleBatchEditChange('descricao', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Fornecedor</label><Combobox value={batchEditData.fornecedor || ''} onChange={v => handleBatchEditChange('fornecedor', v)} options={appSettings.suppliers} placeholder="Manter fornecedor atual"/></div><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Valor (R$)</label><input type="number" placeholder="Manter valor atual" value={batchEditData.valor || ''} onChange={e => handleBatchEditChange('valor', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Categoria</label><Combobox value={batchEditData.categoria || ''} onChange={v => handleBatchEditChange('categoria', v)} options={appSettings.categories} placeholder="Manter categoria atual"/></div><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Centro de Custo</label><Combobox value={batchEditData.centro_custo || ''} onChange={v => handleBatchEditChange('centro_custo', v)} options={appSettings.costCenters} placeholder="Manter centro de custo atual"/></div></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Data da Compra</label><input type="text" placeholder="DD/MM/AAAA" value={batchEditData.data_competencia || ''} onChange={e => handleBatchEditChange('data_competencia', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div><div><label className="text-sm font-medium text-slate-600 dark:text-slate-300">Data Vencimento</label><input type="text" placeholder="DD/MM/AAAA" value={batchEditData.data_vencimento || ''} onChange={e => handleBatchEditChange('data_vencimento', e.target.value)} className="mt-1 w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"/></div></div></div><footer className="flex justify-end p-4 border-t border-slate-200 dark:border-slate-700 space-x-3"><button onClick={() => setIsBatchEditModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-600">Cancelar</button><button onClick={handleSaveBatchEdit} className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700"><SaveIcon className="w-4 h-4 mr-2"/>Salvar Alterações</button></footer></div></div>;
  const renderSuccessToast = () => showSuccessToast && <div className="fixed bottom-5 right-5 z-50 bg-green-500 text-white py-3 px-5 rounded-lg shadow-lg flex items-center animate-fade-in-out"><CheckCircleIcon className="w-6 h-6 mr-3" /><p>{successMessage}</p></div>;

  // Handlers de autenticação
  const handleLogin = (username: string, password: string) => {
    const success = login(username, password);
    if (success) {
      setIsLoggedIn(true);
      setLoginError(false);
    } else {
      setLoginError(true);
    }
  };

  const handleLogout = () => {
    logout();
    setIsLoggedIn(false);
    setShowCompanySelector(true);
  };

  // Se não estiver logado, mostrar tela de login
  if (!isLoggedIn) {
    return <Login onLogin={handleLogin} error={loginError} />;
  }

  // Se estiver na tela de seleção de empresa, mostrar apenas isso
  if (showCompanySelector) {
    return <CompanySelector companies={companies} onSelectCompany={handleSelectCompany} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-sans">
      <nav className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-md sticky top-0 z-40 border-b border-slate-200 dark:border-slate-700">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2 py-3">
              {selectedCompany && (
                <>
                  <span className="text-sm text-slate-600 dark:text-slate-400">Empresa:</span>
                  <button 
                    onClick={handleChangeCompany}
                    className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    {selectedCompany.name}
                  </button>
                </>
              )}
            </div>
            <div className="flex justify-center items-center">
              <button onClick={() => setView('analyzer')} className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${view === 'analyzer' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}><AnalyzerIcon className="w-5 h-5" /><span>Analisador</span></button>
              <button onClick={() => { setView('history'); handleReturnToHistoryList(); }} className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${view === 'history' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}><HistoryIcon className="w-5 h-5" /><span>Histórico</span></button>
              <button onClick={() => setView('settings')} className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${view === 'settings' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}><SettingsIcon className="w-5 h-5" /><span>Configurações</span></button>
            </div>
            <div className="flex items-center">
              <button 
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                Sair
              </button>
            </div>
          </div>
        </div>
      </nav>
      <main className="container mx-auto px-4 py-8 sm:py-12">
        {view === 'analyzer' && renderAnalyzer()}
        {view === 'history' && renderHistory()}
        {view === 'settings' && renderSettings()}
      </main>
      <footer className="text-center py-6 text-sm text-slate-500 dark:text-slate-400"><p>Desenvolvido com React, Tailwind CSS e Gemini AI.</p></footer>
      {renderDeleteTransactionModal()}
      {renderDeleteRunModal()}
      {renderPasswordModal()}
      {renderViewModal()}
      {renderEditModal()}
      {renderBatchEditModal()}
      {renderSuccessToast()}
      <style>{`.animate-fade-in-out { animation: fadeInOut 3s forwards; } @keyframes fadeInOut { 0%, 100% { opacity: 0; } 10%, 90% { opacity: 1; } }`}</style>
    </div>
  );
}

export default App;
