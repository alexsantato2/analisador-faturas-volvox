import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 80;
const DATA_DIR = process.env.DATA_DIR || '/data';
const DATA_FILE = path.join(DATA_DIR, 'database.json');

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Estrutura inicial do banco de dados
const initialData = {
  companies: [
    {
      id: 'default-company-id',
      name: 'Empresa Padrão',
      createdAt: new Date().toISOString()
    }
  ],
  history: [],
  settings: [],
  passwords: [],
  selectedCompanyId: 'default-company-id',
  idCounter: 0
};

// Garantir que o diretório de dados existe
const ensureDataDir = async () => {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch (error) {
    console.error('Error creating data directory:', error);
  }
};

// Carregar dados do arquivo
const loadData = async () => {
  try {
    await ensureDataDir();
    const data = await fs.readFile(DATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.log('No existing data file, creating new one...');
    await saveData(initialData);
    return initialData;
  }
};

// Salvar dados no arquivo
const saveData = async (data) => {
  try {
    await ensureDataDir();
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error saving data:', error);
    throw error;
  }
};

// COMPANIES ENDPOINTS
app.get('/api/companies', async (req, res) => {
  try {
    const data = await loadData();
    res.json(data.companies);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/companies', async (req, res) => {
  try {
    const data = await loadData();
    const newCompany = {
      id: Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15),
      name: req.body.name,
      createdAt: new Date().toISOString()
    };
    data.companies.push(newCompany);
    await saveData(data);
    res.json(newCompany);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/companies/:id', async (req, res) => {
  try {
    const data = await loadData();
    const index = data.companies.findIndex(c => c.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Company not found' });
    }
    data.companies[index] = { ...data.companies[index], name: req.body.name };
    await saveData(data);
    res.json(data.companies[index]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/companies/:id', async (req, res) => {
  try {
    const data = await loadData();
    data.companies = data.companies.filter(c => c.id !== req.params.id);
    if (data.selectedCompanyId === req.params.id) {
      data.selectedCompanyId = null;
    }
    await saveData(data);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// SELECTED COMPANY ENDPOINTS
app.get('/api/selected-company', async (req, res) => {
  try {
    const data = await loadData();
    res.json({ selectedCompanyId: data.selectedCompanyId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/selected-company', async (req, res) => {
  try {
    const data = await loadData();
    data.selectedCompanyId = req.body.companyId;
    await saveData(data);
    res.json({ selectedCompanyId: data.selectedCompanyId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// HISTORY ENDPOINTS
app.get('/api/history', async (req, res) => {
  try {
    const data = await loadData();
    const empresaId = req.query.empresa_id;
    if (empresaId) {
      const filtered = data.history.filter(h => h.empresa_id === empresaId);
      return res.json(filtered);
    }
    res.json(data.history);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/history', async (req, res) => {
  try {
    const data = await loadData();
    const newRunId = data.idCounter + 1;
    
    const transactionsWithRunId = req.body.transactions.map(tx => ({
      ...tx,
      runId: newRunId,
      empresa_id: req.body.empresa_id
    }));

    const newItem = {
      fileName: req.body.fileName,
      importDate: req.body.importDate,
      runId: newRunId,
      empresa_id: req.body.empresa_id,
      transactions: transactionsWithRunId
    };

    data.history.unshift(newItem);
    data.idCounter = newRunId;
    await saveData(data);
    res.json(newItem);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/history/:runId/transaction', async (req, res) => {
  try {
    const data = await loadData();
    const runId = parseInt(req.params.runId);
    const runIndex = data.history.findIndex(h => h.runId === runId);
    
    if (runIndex === -1) {
      return res.status(404).json({ error: 'Run not found' });
    }

    const txIndex = data.history[runIndex].transactions.findIndex(
      tx => tx.id === req.body.id
    );

    if (txIndex === -1) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    data.history[runIndex].transactions[txIndex] = req.body;
    await saveData(data);
    res.json(req.body);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/history/:runId/transactions/batch', async (req, res) => {
  try {
    const data = await loadData();
    const runId = parseInt(req.params.runId);
    const runIndex = data.history.findIndex(h => h.runId === runId);
    
    if (runIndex === -1) {
      return res.status(404).json({ error: 'Run not found' });
    }

    const { transactionIds, updates } = req.body;
    
    data.history[runIndex].transactions = data.history[runIndex].transactions.map(tx => {
      if (transactionIds.includes(tx.id)) {
        return { ...tx, ...updates };
      }
      return tx;
    });

    await saveData(data);
    res.json(data.history[runIndex]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/history/:runId/transaction/:transactionId', async (req, res) => {
  try {
    const data = await loadData();
    const runId = parseInt(req.params.runId);
    const runIndex = data.history.findIndex(h => h.runId === runId);
    
    if (runIndex === -1) {
      return res.status(404).json({ error: 'Run not found' });
    }

    data.history[runIndex].transactions = data.history[runIndex].transactions.filter(
      tx => tx.id !== req.params.transactionId
    );

    if (data.history[runIndex].transactions.length === 0) {
      data.history.splice(runIndex, 1);
    }

    await saveData(data);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/history/:runId', async (req, res) => {
  try {
    const data = await loadData();
    const runId = parseInt(req.params.runId);
    data.history = data.history.filter(h => h.runId !== runId);
    await saveData(data);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// SETTINGS ENDPOINTS
app.get('/api/settings/:empresaId', async (req, res) => {
  try {
    const data = await loadData();
    const settings = data.settings.find(s => s.empresa_id === req.params.empresaId);
    res.json(settings || {
      empresa_id: req.params.empresaId,
      suppliers: [],
      categories: [],
      costCenters: []
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/settings', async (req, res) => {
  try {
    const data = await loadData();
    const index = data.settings.findIndex(s => s.empresa_id === req.body.empresa_id);
    
    if (index >= 0) {
      data.settings[index] = req.body;
    } else {
      data.settings.push(req.body);
    }
    
    await saveData(data);
    res.json(req.body);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PASSWORDS ENDPOINTS
app.get('/api/passwords', async (req, res) => {
  try {
    const data = await loadData();
    res.json(data.passwords);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/passwords', async (req, res) => {
  try {
    const data = await loadData();
    if (!data.passwords.includes(req.body.password)) {
      data.passwords.push(req.body.password);
      await saveData(data);
    }
    res.json(data.passwords);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Servir arquivos estáticos do frontend
app.use(express.static(path.join(__dirname, 'dist')));

// SPA fallback - redirecionar todas as outras rotas para o index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Data directory: ${DATA_DIR}`);
});
