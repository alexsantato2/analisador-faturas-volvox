import { GoogleGenAI, Type } from "@google/genai";
import { Transaction, InvoiceHistoryItem } from '../types';

declare const pdfjsLib: any;

// Utility function to add delay between requests
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Retry logic with exponential backoff
const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> => {
  let lastError: any;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        const delayTime = initialDelay * Math.pow(2, attempt - 1);
        console.log(`Tentativa ${attempt + 1} após ${delayTime}ms...`);
        await delay(delayTime);
      }
      
      return await fn();
    } catch (error: any) {
      lastError = error;
      
      // Check if it's a retryable error (503, 429, or network errors)
      const isRetryable = 
        error?.message?.includes('503') ||
        error?.message?.includes('overloaded') ||
        error?.message?.includes('429') ||
        error?.message?.includes('UNAVAILABLE') ||
        error?.message?.includes('RESOURCE_EXHAUSTED') ||
        error?.message?.includes('rate limit');
      
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      
      console.warn(`Erro retryable detectado (tentativa ${attempt + 1}/${maxRetries + 1}):`, error.message);
    }
  }
  
  throw lastError;
};

// Helper to convert a file to a base64 string
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
  });
};

// Helper to convert PDF pages to image parts
const pdfToImageParts = async (file: File, password?: string) => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer, password }).promise;
    const imageParts = [];

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        if (context) {
            await page.render({ canvasContext: context, viewport: viewport }).promise;
            const base64Data = canvas.toDataURL('image/jpeg').split(',')[1];
            imageParts.push({
                inlineData: {
                    data: base64Data,
                    mimeType: 'image/jpeg'
                }
            });
        }
    }
    return imageParts;
};


/**
 * Etapa 1: Extrai os dados brutos da fatura a partir de suas imagens, excluindo o fornecedor.
 */
const analyzeInvoiceImages = async (imageParts: any[]): Promise<Omit<Transaction, 'id' | 'runId' | 'fornecedor' | 'descricao_original' | 'categoria' | 'centro_custo'>[]> => {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set.");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    const prompt = `
    Você é um assistente financeiro especialista em analisar faturas de cartão de crédito de bancos brasileiros.
    Analise a sequência de imagens da fatura de cartão de crédito fornecida. Extraia todas as transações de compra e a data de vencimento da fatura.

    Siga estas regras estritamente:
    1.  A 'data_competencia' deve ser a data em que a compra foi realizada.
    2.  A 'data_vencimento' é a data de vencimento da fatura inteira e deve ser a mesma para todas as transações extraídas deste documento.
    3.  O 'valor' da transação deve ser um número, não uma string. Use ponto (.) como separador decimal. Remova qualquer formatação de moeda (ex: 'R$').
    4.  As datas devem estar no formato 'DD/MM/AAAA'.
    5.  Ignore qualquer transação que seja um pagamento da fatura ou crédito. Extraia apenas as despesas.
    6.  A 'descricao' deve ser o nome principal da compra. Se houver detalhes adicionais, como informações de cotação de moeda estrangeira (ex: 'Valor em dólar americano...'), mova essa parte para o novo campo 'observacao'. A 'descricao' deve ser limpa e concisa. Se não houver observações, deixe o campo 'observacao' como uma string vazia.
    7.  NÃO tente adivinhar o 'fornecedor', 'categoria' ou 'centro_custo' nesta etapa.

    Retorne os dados como um array JSON, seguindo o schema definido.
  `;

    try {
        return await retryWithBackoff(async () => {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: { parts: [...imageParts, { text: prompt }] },
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                data_competencia: { type: Type.STRING, description: "A data da compra no formato DD/MM/AAAA." },
                                descricao: { type: Type.STRING, description: "A descrição limpa e concisa do estabelecimento ou da compra." },
                                valor: { type: Type.NUMBER, description: "O valor da compra como um número." },
                                data_vencimento: { type: Type.STRING, description: "A data de vencimento da fatura no formato DD/MM/AAAA." },
                                observacao: { type: Type.STRING, description: "Detalhes adicionais da transação, como informações de moeda estrangeira." }
                            },
                            required: ["data_competencia", "descricao", "valor", "data_vencimento", "observacao"],
                        },
                    },
                },
            });

            const jsonText = response.text.trim();
            const parsedData = JSON.parse(jsonText);

            if (!Array.isArray(parsedData)) {
                throw new Error("A resposta da IA não é um array válido.");
            }
            
            return parsedData;
        }, 5, 2000); // 5 tentativas, começando com 2 segundos

    } catch (error) {
        console.error("Error analyzing invoice images (step 1 backend):", error);
        if (error instanceof Error) {
            // Check for specific Gemini errors that might indicate an issue with the document
            if (error.message.includes("The document has no pages") || error.message.includes("INVALID_ARGUMENT")) {
                 throw new Error(`O documento parece estar vazio ou corrompido.`);
            }
            throw new Error(`Falha ao analisar a fatura: ${error.message}`);
        }
        throw new Error("Ocorreu um erro desconhecido na extração inicial de dados.");
    }
}


export const analyzeInvoice = async (file: File, password?: string): Promise<Omit<Transaction, 'id' | 'runId' | 'fornecedor' | 'descricao_original' | 'categoria' | 'centro_custo'>[]> => {
    try {
        let imageParts: any[];
        if (file.type === 'application/pdf') {
            imageParts = await pdfToImageParts(file, password);
        } else {
            const base64Data = await fileToBase64(file);
            imageParts = [{ inlineData: { data: base64Data, mimeType: file.type } }];
        }
        return await analyzeInvoiceImages(imageParts);
    } catch (error: any) {
        // Intercept pdf.js password error and standardize it
        if (error.name === 'PasswordException') {
            throw new Error('PasswordRequired');
        }
        console.error("Error processing file for analysis (step 1 frontend):", error);
        throw error; // Re-throw the original error to be caught by the UI
    }
};


/**
 * Etapa 2: Enriquece as transações preenchendo os campos 'fornecedor', 'categoria' e 'centro_custo'.
 */
export const enrichTransactions = async (
    transactions: Omit<Transaction, 'id' | 'runId' | 'fornecedor' | 'categoria' | 'centro_custo'>[],
    history: InvoiceHistoryItem[],
    categories: string[],
    costCenters: string[]
): Promise<Omit<Transaction, 'id' | 'runId'>[]> => {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set.");
    }
    
    // Delay de 1.5 segundos entre a etapa 1 e etapa 2 para evitar sobrecarga
    await delay(1500);
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Exemplos para o fornecedor
    const supplierExamples = history
        .flatMap(run => run.transactions)
        .filter(tx => tx.fornecedor && tx.fornecedor.trim() !== '' && tx.descricao_original)
        .map(({ descricao_original, fornecedor }) => ({ descricao_original, fornecedor }));
    
    const uniqueSupplierExamples = Array.from(new Map(supplierExamples.reverse().map(e => [e.descricao_original, e])).values()).reverse();
    const limitedSupplierExamples = uniqueSupplierExamples.slice(-200);

    const prompt = `
    Você é um especialista em enriquecimento de dados. Sua tarefa é analisar uma lista de novas transações e preencher os campos 'fornecedor', 'categoria' e 'centro_custo' de forma inteligente, seguindo regras diferentes para cada campo.
    A coluna mais importante para sua análise é a 'descricao_original'.

    **Regra 1: Preenchimento do Fornecedor (Inferência)**
    - Analise a 'descricao_original' para identificar e extrair o nome do fornecedor (loja ou serviço).
    - Use os exemplos históricos abaixo como um guia para aprender os padrões. Você PODE identificar fornecedores que não estão nos exemplos.
    - Se não for possível identificar o fornecedor com confiança, deixe o campo 'fornecedor' como uma string vazia ("").
    - Exemplos Históricos de Fornecedores:
      ${JSON.stringify(limitedSupplierExamples)}

    **Regra 2: Preenchimento de Categoria (Seleção Restrita)**
    - Analise a 'descricao_original' e escolha a categoria mais apropriada da lista de opções VÁLIDAS abaixo.
    - Você SÓ PODE usar uma das categorias fornecidas.
    - Se nenhuma categoria da lista for adequada, deixe o campo 'categoria' como uma string vazia (""). NÃO invente uma nova categoria.
    - Categorias Válidas:
      ${JSON.stringify(categories)}

    **Regra 3: Preenchimento de Centro de Custo (Seleção Restrita)**
    - Analise a 'descricao_original' e escolha o centro de custo mais apropriado da lista de opções VÁLIDAS abaixo.
    - Você SÓ PODE usar um dos centros de custo fornecidos.
    - Se nenhum centro de custo da lista for adequado, deixe o campo 'centro_custo' como uma string vazia (""). NÃO invente um novo centro de custo.
    - Centros de Custo Válidos:
      ${JSON.stringify(costCenters)}
    
    Agora, analise as novas transações abaixo e preencha os campos 'fornecedor', 'categoria' e 'centro_custo' seguindo TODAS as regras acima.
    
    Novas Transações:
    ${JSON.stringify(transactions)}

    Retorne a lista completa de transações como um array JSON, com os campos preenchidos. Mantenha todos os outros campos ('data_competencia', 'descricao', 'descricao_original', 'valor', 'data_vencimento', 'observacao') exatamente como foram recebidos.
    `;
    
    try {
        return await retryWithBackoff(async () => {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: { parts: [{ text: prompt }] },
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                data_competencia: { type: Type.STRING },
                                descricao: { type: Type.STRING },
                                descricao_original: { type: Type.STRING },
                                valor: { type: Type.NUMBER },
                                data_vencimento: { type: Type.STRING },
                                observacao: { type: Type.STRING },
                                fornecedor: { type: Type.STRING, description: "O nome do fornecedor inferido." },
                                categoria: { type: Type.STRING, description: "A categoria selecionada da lista fornecida." },
                                centro_custo: { type: Type.STRING, description: "O centro de custo selecionado da lista fornecida." }
                            },
                            required: ["data_competencia", "descricao", "descricao_original", "valor", "data_vencimento", "observacao", "fornecedor", "categoria", "centro_custo"],
                        },
                    },
                },
            });

            const jsonText = response.text.trim();
            const parsedData = JSON.parse(jsonText);

            if (!Array.isArray(parsedData)) {
                throw new Error("A resposta do enriquecimento da IA não é um array válido.");
            }
            
            return parsedData;
        }, 5, 2000); // 5 tentativas, começando com 2 segundos

    } catch (error) {
        console.error("Error enriching transactions (step 2):", error);
        if (error instanceof Error) {
            throw new Error(`Falha ao enriquecer as transações: ${error.message}`);
        }
        throw new Error("Ocorreu um erro desconhecido durante o enriquecimento dos dados.");
    }
};