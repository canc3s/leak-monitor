import React from 'react';
import { useI18n } from './I18nContext';
import { Globe } from 'lucide-react';

export const LanguageSwitcher: React.FC = () => {
  const { locale, setLocale } = useI18n();

  return (
    <div className="flex items-center space-x-2">
      <Globe className="w-4 h-4 text-slate-500" />
      <button
        onClick={() => setLocale('en')}
        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          locale === 'en'
            ? 'bg-indigo-600 text-white'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
        }`}
      >
        English
      </button>
      <button
        onClick={() => setLocale('zh')}
        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          locale === 'zh'
            ? 'bg-indigo-600 text-white'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
        }`}
      >
        中文
      </button>
    </div>
  );
};
