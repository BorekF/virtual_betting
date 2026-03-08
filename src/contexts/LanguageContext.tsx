import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../services/supabase';
import { useAuth } from './AuthContext';
import { Language, Translations, getTranslations } from '../i18n/translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => Promise<void>;
  t: Translations;
  loading: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [language, setLanguageState] = useState<Language>('en');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUserLanguage();
  }, [user]);

  const loadUserLanguage = async () => {
    if (!user) {
      setLanguageState('en');
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('wallets')
        .select('preferred_language')
        .eq('user_id', user.id)
        .single();

      if (data && !error) {
        setLanguageState((data.preferred_language as Language) || 'en');
      }
    } catch (error) {
      console.error('Error loading language preference:', error);
    } finally {
      setLoading(false);
    }
  };

  const setLanguage = async (newLanguage: Language) => {
    setLanguageState(newLanguage);

    if (user) {
      try {
        const { error } = await supabase
          .from('wallets')
          .update({ preferred_language: newLanguage })
          .eq('user_id', user.id);

        if (error) {
          console.error('Error updating language preference:', error);
        }
      } catch (error) {
        console.error('Error updating language preference:', error);
      }
    }
  };

  const t = getTranslations(language);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, loading }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};


