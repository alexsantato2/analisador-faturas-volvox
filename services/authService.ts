const AUTH_KEY = 'invoice_analyzer_auth';

interface AuthData {
  username: string;
  timestamp: number;
}

export const login = (username: string, password: string): boolean => {
  const validUsername = import.meta.env.VITE_APP_USERNAME;
  const validPassword = import.meta.env.VITE_APP_PASSWORD;

  if (username === validUsername && password === validPassword) {
    const authData: AuthData = {
      username,
      timestamp: Date.now()
    };
    sessionStorage.setItem(AUTH_KEY, JSON.stringify(authData));
    return true;
  }
  return false;
};

export const logout = (): void => {
  sessionStorage.removeItem(AUTH_KEY);
};

export const isAuthenticated = (): boolean => {
  const authDataStr = sessionStorage.getItem(AUTH_KEY);
  if (!authDataStr) return false;

  try {
    const authData: AuthData = JSON.parse(authDataStr);
    const now = Date.now();
    const eightHours = 8 * 60 * 60 * 1000;
    
    if (now - authData.timestamp > eightHours) {
      logout();
      return false;
    }
    
    return true;
  } catch {
    return false;
  }
};

export const getAuthUsername = (): string | null => {
  const authDataStr = sessionStorage.getItem(AUTH_KEY);
  if (!authDataStr) return null;

  try {
    const authData: AuthData = JSON.parse(authDataStr);
    return authData.username;
  } catch {
    return null;
  }
};
