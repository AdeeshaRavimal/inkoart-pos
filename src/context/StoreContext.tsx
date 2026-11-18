import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { db, type StoreSettings } from '../db';
import { setReceiptStoreProfile } from '../utils/receipt';

interface StoreContextType {
  settings: StoreSettings;
  isLoading: boolean;
  updateSettings: (data: Partial<StoreSettings>) => Promise<boolean>;
  reloadSettings: () => Promise<void>;
  isSetupOpen: boolean;
  setIsSetupOpen: (open: boolean) => void;
  isSettingsModalOpen: boolean;
  setIsSettingsModalOpen: (open: boolean) => void;
}

const DEFAULT_SETTINGS: StoreSettings = {
  id: 1,
  store_name: 'My Store',
  tagline: 'Retail & General Merchandise',
  address: '',
  phone: '',
  phone2: '',
  email: '',
  currency_symbol: 'Rs.',
  receipt_footer: 'Thank you for your business! Please come again.',
  logo_data: '',
  enable_services: 1,
  is_setup_completed: 0,
};

const StoreContext = createContext<StoreContextType | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const reloadSettings = useCallback(async () => {
    try {
      const res = await db.store.get();
      if (res.success && res.data) {
        setSettings(res.data);
        setReceiptStoreProfile(res.data);
        if (!res.data.is_setup_completed) {
          setIsSetupOpen(true);
        }
      }
    } catch (e) {
      console.error('Failed to load store settings:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadSettings();
  }, [reloadSettings]);

  const updateSettings = async (partial: Partial<StoreSettings>): Promise<boolean> => {
    try {
      const merged: StoreSettings = { ...settings, ...partial };
      const res = await db.store.update(merged);
      if (res.success) {
        setSettings(merged);
        setReceiptStoreProfile(merged);
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to update store settings:', e);
      return false;
    }
  };

  return (
    <StoreContext.Provider
      value={{
        settings,
        isLoading,
        updateSettings,
        reloadSettings,
        isSetupOpen,
        setIsSetupOpen,
        isSettingsModalOpen,
        setIsSettingsModalOpen,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
};
