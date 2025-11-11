import { apiClient } from './apiClient';

export const getPasswords = async (): Promise<string[]> => {
  try {
    return await apiClient.get<string[]>('/passwords');
  } catch (error) {
    console.error('Error fetching passwords:', error);
    return [];
  }
};

export const addPassword = async (password: string): Promise<string[]> => {
  try {
    return await apiClient.post<string[]>('/passwords', { password });
  } catch (error) {
    console.error('Error adding password:', error);
    return await getPasswords();
  }
};
