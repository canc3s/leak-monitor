import React from 'react';
import Modal from './Modal';
import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

interface ConfirmDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'danger' | 'warning' | 'info';
}

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
    isOpen,
    onClose,
    onConfirm,
    title,
    message,
    confirmText,
    cancelText,
    type = 'danger'
}) => {
    const { t } = useI18n();

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-md">
            <div className="flex flex-col gap-4">
                <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-full shrink-0 ${type === 'danger' ? 'bg-red-100 text-red-600' :
                            type === 'warning' ? 'bg-yellow-100 text-yellow-600' :
                                'bg-blue-100 text-blue-600'
                        }`}>
                        <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-slate-600">{message}</p>
                    </div>
                </div>

                <div className="flex justify-end gap-3 mt-4">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors font-medium"
                    >
                        {cancelText ?? t('cancel')}
                    </button>
                    <button
                        onClick={() => {
                            onConfirm();
                            onClose();
                        }}
                        className={`px-4 py-2 text-white rounded-lg transition-colors font-medium ${type === 'danger' ? 'bg-red-600 hover:bg-red-700' :
                                type === 'warning' ? 'bg-yellow-600 hover:bg-yellow-700' :
                                    'bg-blue-600 hover:bg-blue-700'
                            }`}
                    >
                        {confirmText ?? t('confirm')}
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default ConfirmDialog;
