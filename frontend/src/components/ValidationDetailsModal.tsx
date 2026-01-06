import React from 'react';
import { Clock, Fingerprint, Shield, Tag, FileJson } from 'lucide-react';
import Modal from './ui/Modal';
import { useI18n } from '../i18n/I18nContext';

interface FindingValidation {
    id: number;
    validator_id: string;
    is_valid: boolean;
    identity: string;
    account_id: string;
    scopes: string[];
    meta: any;
    validation_time: string;
    secret?: string;
}

interface ValidationDetailsModalProps {
    isOpen: boolean;
    onClose: () => void;
    item: FindingValidation | null;
}

const ValidationDetailsModal: React.FC<ValidationDetailsModalProps> = ({
    isOpen,
    onClose,
    item
}) => {
    const { t } = useI18n();

    if (!item) return null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('validationDetails') || "Validation Details"}>
            <div className="space-y-6">
                {/* Header Info */}
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-500">{t('identity') || "Identity"}</span>
                        <span className="text-sm font-bold text-gray-900">{item.identity}</span>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-500">{t('validator') || "Validator"}</span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-mono">
                            <Shield className="w-3 h-3 mr-1" />
                            {item.validator_id}
                        </span>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-500">{t('validationTime') || "Validated At"}</span>
                        <span className="text-sm text-gray-900 flex items-center">
                            <Clock className="w-3 h-3 mr-1 text-gray-400" />
                            {new Date(item.validation_time).toLocaleString()}
                        </span>
                    </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 gap-4">
                    <div className="border border-gray-200 rounded-md p-3">
                        <h4 className="text-xs font-semibold text-gray-500 uppercase flex items-center mb-2">
                            <Fingerprint className="w-3.5 h-3.5 mr-1.5" />
                            {t('accountId') || "Account ID"}
                        </h4>
                        <div className="font-mono text-sm bg-gray-50 p-2 rounded text-gray-800 break-all">
                            {item.account_id || "N/A"}
                        </div>
                    </div>

                    <div className="border border-gray-200 rounded-md p-3">
                        <h4 className="text-xs font-semibold text-gray-500 uppercase flex items-center mb-2">
                            <Tag className="w-3.5 h-3.5 mr-1.5" />
                            {t('scopes') || "Scopes / Permissions"}
                        </h4>
                        {item.scopes && item.scopes.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                                {item.scopes.map((scope, idx) => (
                                    <span key={idx} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                        {scope}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <span className="text-sm text-gray-400 italic">No specific scopes returned.</span>
                        )}
                    </div>

                    <div className="border border-gray-200 rounded-md p-3">
                        <h4 className="text-xs font-semibold text-gray-500 uppercase flex items-center mb-2">
                            <FileJson className="w-3.5 h-3.5 mr-1.5" />
                            {t('metaData') || "Raw Response Data"}
                        </h4>
                        <pre className="bg-gray-900 text-gray-100 p-3 rounded text-xs font-mono overflow-x-auto max-h-60">
                            {JSON.stringify(item.meta, null, 2)}
                        </pre>
                    </div>
                </div>

                <div className="flex justify-end pt-2">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium text-sm transition-colors"
                    >
                        {t('close') || "Close"}
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default ValidationDetailsModal;
