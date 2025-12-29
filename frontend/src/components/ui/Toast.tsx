import React, { createContext, useContext, useState, useCallback } from 'react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
    id: string;
    type: ToastType;
    message: string;
    detail?: string;
    duration?: number;
}

interface ToastContextType {
    addToast: (type: ToastType, message: string, detail?: string, duration?: number) => void;
    success: (message: string, duration?: number) => void;
    error: (message: string, errorObjOrDuration?: any, duration?: number) => void;
    info: (message: string, duration?: number) => void;
    warning: (message: string, duration?: number) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const removeToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    const addToast = useCallback((type: ToastType, message: string, detail?: string, duration = 3000) => {
        const id = Math.random().toString(36).substring(2, 9);
        setToasts(prev => [...prev, { id, type, message, detail, duration }]);

        if (duration > 0) {
            setTimeout(() => {
                removeToast(id);
            }, duration);
        }
    }, [removeToast]);

    const success = (message: string, duration?: number) => addToast('success', message, undefined, duration);

    // Enhanced error handler that accepts an optional error object
    const error = (message: string, errorObjOrDuration?: any, duration?: number) => {
        let detail = undefined;
        let finalDuration = 3000;

        if (typeof errorObjOrDuration === 'number') {
            finalDuration = errorObjOrDuration;
        } else if (errorObjOrDuration) {
            // Safe extraction of error message
            if (errorObjOrDuration.response?.data?.detail) {
                // FastAPI default error structure
                const d = errorObjOrDuration.response.data.detail;
                detail = typeof d === 'string' ? d : JSON.stringify(d);
            } else if (errorObjOrDuration.message) {
                // Standard Error object
                detail = errorObjOrDuration.message;
            } else if (typeof errorObjOrDuration === 'string') {
                detail = errorObjOrDuration;
            }

            if (typeof duration === 'number') {
                finalDuration = duration;
            }
        }
        addToast('error', message, detail, finalDuration);
    };

    const info = (message: string, duration?: number) => addToast('info', message, undefined, duration);
    const warning = (message: string, duration?: number) => addToast('warning', message, undefined, duration);

    return (
        <ToastContext.Provider value={{ addToast, success, error, info, warning }}>
            {children}
            <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
                {toasts.map(toast => (
                    <div
                        key={toast.id}
                        className={`
                            pointer-events-auto flex items-start gap-3 p-4 rounded-xl shadow-lg border backdrop-blur-md animate-in slide-in-from-right-full duration-300
                            ${toast.type === 'success' ? 'bg-green-50/90 border-green-200 text-green-800' : ''}
                            ${toast.type === 'error' ? 'bg-red-50/90 border-red-200 text-red-800' : ''}
                            ${toast.type === 'info' ? 'bg-blue-50/90 border-blue-200 text-blue-800' : ''}
                            ${toast.type === 'warning' ? 'bg-yellow-50/90 border-yellow-200 text-yellow-800' : ''}
                        `}
                        style={{ minWidth: '300px', maxWidth: '400px' }}
                    >
                        <div className="shrink-0 mt-0.5">
                            {toast.type === 'success' && <CheckCircle className="w-5 h-5 text-green-600" />}
                            {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-red-600" />}
                            {toast.type === 'info' && <Info className="w-5 h-5 text-blue-600" />}
                            {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-yellow-600" />}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium whitespace-pre-wrap">{toast.message}</div>
                            {toast.detail && (
                                <div className="mt-1 text-xs opacity-90 font-mono break-all bg-black/5 p-1.5 rounded">
                                    {toast.detail}
                                </div>
                            )}
                        </div>
                        <button
                            onClick={() => removeToast(toast.id)}
                            className="shrink-0 p-1 hover:bg-black/5 rounded-lg transition-colors"
                        >
                            <X className="w-4 h-4 opacity-50" />
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};

export const useToast = () => {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast must be used within a ToastProvider');
    }
    return context;
};
