import React, { createContext, useState, useContext, useMemo, useEffect } from 'react';

// Create two separate contexts
const LocalizationContext = createContext(undefined);
const ThemeContext = createContext(undefined);

// --- Theme Hook & Provider ---
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a LocalizationProvider that includes Theme functionality');
  }
  return context;
};

const ThemeController = ({ children }) => {
    const [theme, setTheme] = useState(() => {
        if (typeof window !== 'undefined' && window.localStorage) {
            const storedTheme = window.localStorage.getItem('theme');
            if (storedTheme) return storedTheme;
            return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        return 'dark';
    });

    useEffect(() => {
        const root = window.document.documentElement;
        if (theme === 'dark') {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
        localStorage.setItem('theme', theme);
    }, [theme]);

    const toggleTheme = () => {
        setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
    };

    const value = { theme, toggleTheme };
    return React.createElement(ThemeContext.Provider, { value }, children);
};


// --- Localization Hook & Main Provider ---
export const useLocalization = () => {
  const context = useContext(LocalizationContext);
  if (context === undefined) {
    throw new Error('useLocalization must be used within a LocalizationProvider');
  }
  return context;
};

export const LocalizationProvider = ({ children }) => {
  const [language, setLanguage] = useState('ar');
  const [translations, setTranslations] = useState(null);

  useEffect(() => {
    const fetchTranslations = async () => {
      try {
        const [enResponse, arResponse] = await Promise.all([
          fetch('./locales/en.json'),
          fetch('./locales/ar.json')
        ]);
        if (!enResponse.ok || !arResponse.ok) {
          throw new Error('Failed to load translation files');
        }
        const en = await enResponse.json();
        const ar = await arResponse.json();
        setTranslations({ en, ar });
      } catch (error) {
        console.error("Could not load translations:", error);
        // Fallback to prevent app crash, though text will be missing.
        setTranslations({ en: {}, ar: {} }); 
      }
    };
    fetchTranslations();
  }, []);


  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  const t = useMemo(() => (key) => {
    if (!translations) {
      return key; // Return key if translations are not loaded yet
    }
    return translations[language]?.[key] || key;
  }, [language, translations]);

  const value = {
    language,
    setLanguage,
    t,
  };

  if (!translations) {
    return null; // Render nothing while loading translations
  }
  
  // Wrap the localization provider with the theme controller
  return (
    React.createElement(ThemeController, null,
        React.createElement(LocalizationContext.Provider, { value },
            children
        )
    )
  );
};
