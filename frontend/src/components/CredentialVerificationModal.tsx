import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from './ui/Toast'; // Adjust path if necessary
import Modal from './ui/Modal';
import { Check, ShieldCheck } from 'lucide-react';

interface Finding {
    id: number;
    rule_id: string;
    description: string;
    severity: string;
    match: string;
    // ... add other fields if used
}

interface CredentialVerificationModalProps {
    isOpen: boolean;
    onClose: () => void;
    // detailed items from findings
    findings?: Finding[];
    // Generic items for re-verification
    verificationItems?: { id: number; secret: string; validatorId?: string }[];
    // OR optional initial values for manual mode
    initialValidatorId?: string;
    initialSecret?: string;
    onVerificationComplete?: (results: any) => void;
}

const CredentialVerificationModal: React.FC<CredentialVerificationModalProps> = ({
    isOpen,
    onClose,
    findings = [],
    verificationItems = [],
    initialValidatorId = '',
    initialSecret = '',
    onVerificationComplete
}) => {
    const { t } = useI18n();
    const format = (key: string, vars?: Record<string, any>) => {
        const raw = t(key);
        if (!vars) return raw;
        return raw.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
    };
    const { success, error: toastError } = useToast();

    const [availableValidators, setAvailableValidators] = useState<any[]>([]);

    // Core State
    const [validatorId, setValidatorId] = useState(initialValidatorId);
    const [secret, setSecret] = useState(initialSecret);
    const [stripChars, setStripChars] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);

    // Results
    const [singleResult, setSingleResult] = useState<any>(null);

    // Bulk State
    const [bulkItems, setBulkItems] = useState<{ id: number; secret: string; status: 'pending' | 'verifying' | 'valid' | 'invalid'; error?: string }[]>([]);
    const [bulkProgress, setBulkProgress] = useState(0);
    const [bulkResult, setBulkResult] = useState<any>(null);

    // Initial Data Loading
    useEffect(() => {
        if (isOpen) {
            axios.get('/api/validators/list').then(res => setAvailableValidators(res.data)).catch(console.error);
        }
    }, [isOpen]);

    // Reset or Initialize when opening
    useEffect(() => {
        if (!isOpen) return;

        // Reset
        setSingleResult(null);
        setBulkResult(null);
        setBulkProgress(0);
        setIsVerifying(false);
        setStripChars('');

        if (findings.length > 0) {
            // Finding Mode
            if (findings.length === 1) {
                // Single Finding
                setSecret(findings[0].match);
                // Auto-select validator
                const rule = findings[0].rule_id.toLowerCase();
                const match = availableValidators.find(v => rule.includes(v.id.split('-')[0]));
                setValidatorId(match ? match.id : (availableValidators[0]?.id || ''));
                setBulkItems([]);
            } else {
                // Bulk Findings
                setValidatorId(availableValidators[0]?.id || '');
                const items = findings.map(f => ({
                    id: f.id,
                    secret: f.match,
                    status: 'pending' as const
                }));
                setBulkItems(items);
                setSecret(''); // clear single secret
            }
        } else if (verificationItems.length > 0) {
            // Generic Verification Mode (e.g. from ValidationResults)
            if (verificationItems.length === 1) {
                setSecret(verificationItems[0].secret);
                setValidatorId(verificationItems[0].validatorId || initialValidatorId || (availableValidators[0]?.id || ''));
                setBulkItems([]);
            } else {
                setValidatorId(verificationItems[0].validatorId || initialValidatorId || (availableValidators[0]?.id || ''));
                const items = verificationItems.map(f => ({
                    id: f.id,
                    secret: f.secret,
                    status: 'pending' as const
                }));
                setBulkItems(items);
                setSecret('');
            }
        } else {
            // Manual Mode
            setSecret(initialSecret);
            setValidatorId(initialValidatorId || (availableValidators[0]?.id || ''));
            setBulkItems([]);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    // Handle validator selection update when validators load
    useEffect(() => {
        if (isOpen && !validatorId && availableValidators.length > 0) {
            if (findings.length === 1) {
                const rule = findings[0].rule_id.toLowerCase();
                const match = availableValidators.find(v => rule.includes(v.id.split('-')[0]));
                setValidatorId(match ? match.id : availableValidators[0].id);
            } else if (verificationItems.length === 1 && verificationItems[0].validatorId) {
                setValidatorId(verificationItems[0].validatorId);
            } else if (!validatorId) {
                setValidatorId(availableValidators[0].id);
            }
        }
    }, [availableValidators, isOpen, validatorId, findings, verificationItems]);


    const getStripSet = (chars: string) => {
        // Handle common escape sequences if typed literally
        let processed = chars
            .replace(/\\n/g, '\n')
            .replace(/\\t/g, '\t')
            .replace(/\\r/g, '\r')
            .replace(/\\"/g, '"')
            .replace(/\\'/g, "'");
        return processed;
    };

    const strip = (s: string) => {
        if (!stripChars) return s;
        const chars = getStripSet(stripChars);

        let start = 0;
        let end = s.length;
        while (start < end && chars.includes(s[start])) start++;
        while (end > start && chars.includes(s[end - 1])) end--;
        return s.substring(start, end);
    };

    const handleRunVerify = async () => {
        setIsVerifying(true);
        try {
            if (bulkItems.length > 0) {
                // Bulk Verify
                let validCount = 0;
                setBulkProgress(0);
                const newItems = [...bulkItems];

                // Group by stripped secret
                const secretGroups: Record<string, number[]> = {};
                newItems.forEach((item, index) => {
                    // Initialize status
                    newItems[index] = { ...item, status: 'verifying', error: undefined };

                    const s = strip(item.secret);
                    if (!secretGroups[s]) secretGroups[s] = [];
                    secretGroups[s].push(index);
                });
                setBulkItems([...newItems]);

                const uniqueSecrets = Object.keys(secretGroups);
                let processedCount = 0;

                for (let i = 0; i < uniqueSecrets.length; i++) {
                    const secretToTest = uniqueSecrets[i];
                    const indices = secretGroups[secretToTest];
                    const representativeId = newItems[indices[0]].id;

                    try {
                        const res = await axios.post('/api/validators/verify', {
                            validator_id: validatorId,
                            secret: secretToTest,
                            finding_id: representativeId
                        });

                        indices.forEach(idx => {
                            if (res.data.is_valid) {
                                newItems[idx] = { ...newItems[idx], status: 'valid' };
                            } else {
                                newItems[idx] = { ...newItems[idx], status: 'invalid', error: res.data.raw_response };
                            }
                        });

                        if (res.data.is_valid) validCount += indices.length;

                    } catch (e: any) {
                        indices.forEach(idx => {
                            newItems[idx] = { ...newItems[idx], status: 'invalid', error: e.message };
                        });
                    }

                    processedCount += indices.length;
                    setBulkItems([...newItems]);
                    setBulkProgress(processedCount);
                }


                const result = { total: bulkItems.length, valid: validCount, items: newItems };
                setBulkResult(result);
                if (onVerificationComplete) onVerificationComplete(result);

                if (validCount > 0) success(format('bulkVerificationComplete', { count: validCount, total: bulkItems.length }) || `Bulk Verification: ${validCount} valid`);

            } else {
                // Single Verify (Manual or Finding)
                const secretToTest = strip(secret);
                const findingId = (findings.length === 1) ? findings[0].id : null;

                const res = await axios.post('/api/validators/verify', {
                    validator_id: validatorId,
                    secret: secretToTest,
                    finding_id: findingId
                });
                setSingleResult(res.data);
                if (onVerificationComplete) onVerificationComplete(res.data);

                if (res.data.is_valid) success(t('verificationSuccess') || 'Verified Successfully');
                else toastError(t('verificationFailed') || 'Verification Failed');
            }
        } catch (e) {
            toastError(t('verificationError') || 'Error during verification');
        } finally {
            setIsVerifying(false);
        }
    };

    // Derived title
    const isBulk = bulkItems.length > 0;
    const title = isBulk
        ? (t('bulkVerify') || 'Bulk Verify')
        : (t('verifyCredential') || 'Verify Credential');

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-xl">
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('selectValidator')}</label>
                    <select
                        className="w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm p-2 border"
                        value={validatorId}
                        onChange={(e) => setValidatorId(e.target.value)}
                    >
                        <option value="">{t('selectValidator')}</option>
                        {availableValidators.map(v => (
                            <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('stripCharacters')}
                        <span className="text-gray-400 font-normal ml-2 text-xs">({t('stripPlaceholder')})</span>
                    </label>
                    <input
                        type="text"
                        className="w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm p-2 border font-mono"
                        value={stripChars}
                        onChange={(e) => setStripChars(e.target.value)}
                        placeholder={t('stripPlaceholder')}
                    />
                </div>

                {!isBulk && (
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">{t('credentialSecret')}</label>
                        <textarea
                            className="w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm font-mono h-24 p-2 border"
                            value={secret}
                            onChange={(e) => setSecret(e.target.value)}
                        />
                        {stripChars && (
                            <div className="mt-2 text-xs text-gray-500">
                                <span className="font-medium">{t('preview') || "Preview via Strip"}: </span>
                                <span className="font-mono bg-gray-50 px-1 rounded border border-gray-200 text-gray-700 break-all">
                                    {strip(secret)}
                                </span>
                            </div>
                        )}
                    </div>
                )}

                {
                    isBulk && (
                        <div className="border border-gray-200 rounded-lg overflow-hidden max-h-[300px] overflow-y-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50 sticky top-0">
                                    <tr>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('idLabel')}</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('secretPreview')}</th>
                                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">{t('statusLabel')}</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {bulkItems.map(item => {
                                        const displaySecret = strip(item.secret);
                                        return (
                                            <tr key={item.id}>
                                                <td className="px-4 py-2 text-xs font-mono text-gray-500">{item.id}</td>
                                                <td className="px-4 py-2 text-xs font-mono text-gray-700 truncate max-w-[200px]" title={displaySecret}>
                                                    {displaySecret}
                                                </td>
                                                <td className="px-4 py-2 text-right">
                                                    {item.status === 'pending' && <span className="text-gray-400 text-xs">{t('pending')}</span>}
                                                    {item.status === 'verifying' && <span className="text-indigo-600 text-xs animate-pulse">{t('verifying')}</span>}
                                                    {item.status === 'valid' && <span className="text-green-600 text-xs font-bold flex items-center justify-end gap-1"><Check className="w-3 h-3" /> {t('valid')}</span>}
                                                    {item.status === 'invalid' && <span className="text-red-600 text-xs flex items-center justify-end gap-1" title={item.error}><ShieldCheck className="w-3 h-3" /> {t('invalid')}</span>}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )
                }

                {
                    isBulk && bulkProgress > 0 && bulkProgress < bulkItems.length && (
                        <div className="w-full bg-gray-200 rounded-full h-2.5">
                            <div className="bg-indigo-600 h-2.5 rounded-full" style={{ width: `${(bulkProgress / bulkItems.length) * 100}%` }}></div>
                        </div>
                    )
                }

                {/* Results Display for Single Item */}
                {
                    !isBulk && singleResult && (
                        <div className={`p-4 rounded-md ${singleResult.is_valid ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                            <p className="font-medium flex items-center gap-2">
                                {singleResult.is_valid ? <Check className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                                {singleResult.is_valid ? t('validCredential') : t('invalidCredential')}
                            </p>
                            {singleResult.identity && <p className="text-sm mt-1">{t('identityLabel')}: {singleResult.identity}</p>}
                            {!singleResult.is_valid && singleResult.raw_response && (
                                <p className="text-xs mt-1 font-mono">{singleResult.raw_response}</p>
                            )}
                        </div>
                    )
                }

                {/* Results Display for Bulk */}
                {
                    isBulk && bulkResult && (
                        <div className={`p-4 rounded-md ${bulkResult.valid > 0 ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                            <div>
                                <p className="font-medium">{t('bulkVerificationComplete')}</p>
                                <p>{format('bulkVerificationResult', { valid: bulkResult.valid, total: bulkResult.total })}</p>
                            </div>
                        </div>
                    )
                }

                <div className="flex justify-end gap-3 mt-6">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                    >
                        {t('cancel')}
                    </button>
                    <button
                        onClick={handleRunVerify}
                        disabled={isVerifying || !validatorId}
                        className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                    >
                        {isVerifying && <div className="animate-spin mr-2 h-4 w-4 border-2 border-white border-t-transparent rounded-full" />}
                        {t('verify') || 'Verify'}
                    </button>
                </div>
            </div >
        </Modal >
    );
};

export default CredentialVerificationModal;
