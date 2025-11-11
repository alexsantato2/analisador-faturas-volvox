import { Company } from '../types';
import { apiClient } from './apiClient';

export const getCompanies = async (): Promise<Company[]> => {
  try {
    const companies = await apiClient.get<Company[]>('/companies');
    
    if (companies.length === 0) {
      const defaultCompany = await apiClient.post<Company>('/companies', {
        name: 'Empresa Padrão'
      });
      return [defaultCompany];
    }
    
    return companies;
  } catch (error) {
    console.error('Error fetching companies:', error);
    return [];
  }
};

export const getSelectedCompany = async (): Promise<Company | null> => {
  try {
    const companies = await getCompanies();
    const { selectedCompanyId } = await apiClient.get<{ selectedCompanyId: string | null }>('/selected-company');
    
    if (selectedCompanyId) {
      const company = companies.find(c => c.id === selectedCompanyId);
      if (company) return company;
    }
    
    if (companies.length > 0) {
      await setSelectedCompany(companies[0].id);
      return companies[0];
    }
    
    return null;
  } catch (error) {
    console.error('Error getting selected company:', error);
    return null;
  }
};

export const setSelectedCompany = async (companyId: string): Promise<void> => {
  try {
    await apiClient.post('/selected-company', { companyId });
  } catch (error) {
    console.error('Error setting selected company:', error);
  }
};

export const addCompany = async (name: string): Promise<Company[]> => {
  try {
    await apiClient.post<Company>('/companies', { name });
    return await getCompanies();
  } catch (error) {
    console.error('Error adding company:', error);
    return await getCompanies();
  }
};

export const updateCompany = async (id: string, name: string): Promise<Company[]> => {
  try {
    await apiClient.put(`/companies/${id}`, { name });
    return await getCompanies();
  } catch (error) {
    console.error('Error updating company:', error);
    return await getCompanies();
  }
};

export const deleteCompany = async (id: string): Promise<Company[]> => {
  try {
    await apiClient.delete(`/companies/${id}`);
    return await getCompanies();
  } catch (error) {
    console.error('Error deleting company:', error);
    return await getCompanies();
  }
};
