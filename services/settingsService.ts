import { AppSettings } from '../types';
import { apiClient } from './apiClient';

const getDefaultSettings = (empresa_id: string): AppSettings => ({
    empresa_id,
    suppliers: [],
    categories: [],
    costCenters: [],
});

export const getSettings = async (empresa_id: string): Promise<AppSettings> => {
    try {
        const settings = await apiClient.get<AppSettings>(`/settings/${empresa_id}`);
        return { ...getDefaultSettings(empresa_id), ...settings };
    } catch (error) {
        console.error('Error fetching settings:', error);
        return getDefaultSettings(empresa_id);
    }
};

export const saveSettings = async (settings: AppSettings): Promise<void> => {
    try {
        await apiClient.post('/settings', settings);
    } catch (error) {
        console.error('Error saving settings:', error);
    }
};

export const addItemToSettings = async (
    empresa_id: string,
    key: keyof AppSettings, 
    value: string
): Promise<AppSettings> => {
    if (!value || value.trim() === '') return await getSettings(empresa_id);
    
    const settings = await getSettings(empresa_id);
    const list = settings[key];

    if (key === 'empresa_id' || !Array.isArray(list)) return settings;

    if (!list.find(item => item.toLowerCase() === value.toLowerCase())) {
        const updatedList = [...list, value].sort((a, b) => a.localeCompare(b));
        const updatedSettings = { ...settings, [key]: updatedList };
        await saveSettings(updatedSettings);
        return updatedSettings;
    }
    return settings;
};

export const addMultipleItemsToSettings = async (
    empresa_id: string,
    key: keyof AppSettings,
    values: string[]
): Promise<AppSettings> => {
    if (!values || values.length === 0) return await getSettings(empresa_id);

    const settings = await getSettings(empresa_id);
    const list = settings[key];
    
    if (key === 'empresa_id' || !Array.isArray(list)) return settings;
    
    const lowercasedList = new Set(list.map(item => item.toLowerCase()));

    const newItems = values.filter(value => {
        const trimmedValue = value.trim();
        return trimmedValue !== '' && !lowercasedList.has(trimmedValue.toLowerCase());
    });

    if (newItems.length > 0) {
        const uniqueNewItems = Array.from(new Set(newItems));
        const updatedList = [...list, ...uniqueNewItems].sort((a, b) => a.localeCompare(b));
        const updatedSettings = { ...settings, [key]: updatedList };
        await saveSettings(updatedSettings);
        return updatedSettings;
    }

    return settings;
};
