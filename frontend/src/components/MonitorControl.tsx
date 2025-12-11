import React from 'react';
import axios from 'axios';
import { Play, Square, Github, Send } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from './ui/Toast';

interface MonitorProps {
    name: string;
    type: 'github' | 'telegram';
    status: string;
    onUpdate: () => void;
}

const MonitorRow: React.FC<MonitorProps> = ({ name, type, status, onUpdate }) => {
    const { t } = useI18n();
    const { error: toastError } = useToast();
    const isRunning = status === 'running';
    const Icon = type === 'github' ? Github : Send;

    const handleToggle = async () => {
        const action = isRunning ? 'stop' : 'start';
        try {
            await axios.post(`/api/control/${type}/${action}`);
            onUpdate();
        } catch (e) {
            console.error(e);
            toastError(`${t('failedToSaveAlert')} ${action} ${name}`);
        }
    };

    return (
        <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 transition-colors">
            <div className="flex items-center space-x-4">
                <div className={`p-2 rounded-lg ${type === 'github' ? 'bg-slate-200 text-slate-700' : 'bg-blue-50 text-blue-600'}`}>
                    <Icon className="w-5 h-5" />
                </div>
                <div>
                    <h4 className="font-medium text-slate-900">{name}</h4>
                    <div className="flex items-center space-x-2 mt-1">
                        <div className={`w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                        <span className="text-xs text-slate-500 capitalize">{status}</span>
                    </div>
                </div>
            </div>

            <button
                onClick={handleToggle}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 
                    ${isRunning
                        ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                        : 'bg-green-50 text-green-600 hover:bg-green-100 border border-green-200'
                    }`}
            >
                {isRunning ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isRunning ? t('stop') : t('start')}</span>
            </button>
        </div>
    );
};

export default MonitorRow;
