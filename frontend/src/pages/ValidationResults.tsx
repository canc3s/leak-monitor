import { useState, useEffect } from 'react';
import axios from 'axios';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';
import { ShieldCheck, Copy, Check, Trash2, RefreshCw, Eye, EyeOff } from 'lucide-react';
import CredentialVerificationModal from '../components/CredentialVerificationModal';
import ConfirmDialog from '../components/ui/ConfirmDialog';

interface FindingValidation {
    id: number;
    validator_id: string;
    is_valid: boolean;
    identity: string;
    account_id: string;
    scopes: string[];
    meta: any;
    validation_time: string;
    secret?: string; // Added secret field
}

// Helper to mask secret
const MaskedSecret = ({ secret }: { secret?: string }) => {
    const [visible, setVisible] = useState(false);
    const [copied, setCopied] = useState(false);

    if (!secret) return <span className="text-gray-400 italic">N/A</span>;

    const copyToClipboard = async () => {
        try {
            await navigator.clipboard.writeText(secret);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy', err);
        }
    };

    return (
        <div className="flex items-center gap-2 group">
            <div className="font-mono text-xs bg-gray-50 px-2 py-1 rounded border border-gray-200 max-w-[150px] truncate">
                {visible ? secret : `${secret.substring(0, 4)}...${secret.substring(secret.length - 4)}`}
            </div>
            <button onClick={() => setVisible(!visible)} className="text-gray-400 hover:text-indigo-600 transition-colors opacity-0 group-hover:opacity-100">
                {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
            <button onClick={copyToClipboard} className="text-gray-400 hover:text-indigo-600 transition-colors opacity-0 group-hover:opacity-100">
                {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
        </div>
    );
};

const ValidationResults = () => {
    const { t } = useI18n();
    const { success, error } = useToast();
    const [results, setResults] = useState<FindingValidation[]>([]);
    const [loading, setLoading] = useState(true);

    // Filters and Selection
    const [validatorFilter, setValidatorFilter] = useState('');
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

    // Modal States
    const [isVerifyOpen, setIsVerifyOpen] = useState(false);
    const [itemsToVerify, setItemsToVerify] = useState<{ id: number, secret: string, validatorId: string }[]>([]);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [idsToDelete, setIdsToDelete] = useState<number[]>([]);

    useEffect(() => {
        fetchResults();
    }, []);

    const fetchResults = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/validators/results');
            setResults(res.data);
        } catch (e) {
            error("Failed to fetch validation results", e);
        } finally {
            setLoading(false);
        }
    };

    const filteredResults = results.filter(r =>
        !validatorFilter || r.validator_id === validatorFilter
    );

    const validators = Array.from(new Set(results.map(r => r.validator_id)));

    // Selection Handlers
    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedIds(new Set(filteredResults.map(r => r.id)));
        } else {
            setSelectedIds(new Set());
        }
    };

    const handleSelectOne = (id: number) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedIds(newSet);
    };

    // Actions
    const handleDelete = async (ids: number[]) => {
        try {
            if (ids.length === 1) {
                await axios.delete(`/api/validators/results/${ids[0]}`);
            } else {
                // Using bulk delete endpoint (implied it exists or loop)
                // For safety let's loop if bulk endpoint not sure, but I added batch endpoint in previous step 'api/validators/results/batch'? 
                // Ah, I added `/results/batch` DELETE.
                await axios.delete('/api/validators/results/batch', { data: ids });
            }
            success(t('deletedSuccessfully') || 'Deleted successfully');
            setResults(results.filter(r => !ids.includes(r.id)));
            setSelectedIds(prev => {
                const next = new Set(prev);
                ids.forEach(id => next.delete(id));
                return next;
            });
            setIsDeleteOpen(false);
        } catch (e) {
            error(t('deleteFailed') || 'Delete failed');
        }
    };

    const handleReverify = (items: FindingValidation[]) => {
        const verifyItems = items.map(i => ({
            id: i.id,
            secret: i.secret || '', // Should exist if added column
            validatorId: i.validator_id
        })).filter(i => i.secret); // Only verify if secret exists

        if (verifyItems.length === 0) {
            error(t('noSecretsToVerify') || 'No secrets available to verify');
            return;
        }

        setItemsToVerify(verifyItems);
        setIsVerifyOpen(true);
    };

    const onVerificationComplete = async (result: any) => {
        try {
            // Logic: if invalid, delete it.
            // We pass the "ValidationResult.id" as a way to track.

            const isSingle = !result.bulk;

            if (isSingle) {
                const isValid = result.is_valid;
                const item = itemsToVerify[0]; // The item we processed
                if (!isValid) {
                    // Delete the validation record
                    await axios.delete(`/api/validators/results/${item.id}`);
                    success(t('credentialInvalidDeleted') || 'Credential expired and deleted');
                    setResults(prev => prev.filter(r => r.id !== item.id));
                } else {
                    // It is valid. Validate created a NEW record. Delete old one to update.
                    await axios.delete(`/api/validators/results/${item.id}`);
                    fetchResults(); // Refresh to show new timestamp/ID
                    success(t('credentialReverified') || 'Re-verified successfully');
                }
                setIsVerifyOpen(false); // Close modal
            } else {
                // Bulk
                const invalidIds = result.items.filter((i: any) => i.status === 'invalid').map((i: any) => i.id);
                const validIds = result.items.filter((i: any) => i.status === 'valid').map((i: any) => i.id);

                if (invalidIds.length > 0) {
                    await axios.delete('/api/validators/results/batch', { data: invalidIds });
                }

                if (validIds.length > 0) {
                    await axios.delete('/api/validators/results/batch', { data: validIds });
                }

                fetchResults();
                success(t('bulkReverifyComplete') || 'Bulk Re-verification Complete');
            }
        } catch (e) {
            console.error("Error handling verification result", e);
            error("Error handling verification result");
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <ShieldCheck className="w-8 h-8 text-green-600" />
                        {t('verifiedCredentials') || 'Verified Credentials'}
                    </h1>
                    <p className="text-gray-500 mt-1">{t('verifiedCredentialsDesc') || 'List of confirmed valid credentials'}</p>
                </div>
                <div className="flex items-center gap-3">
                    <select
                        value={validatorFilter}
                        onChange={(e) => setValidatorFilter(e.target.value)}
                        className="border-gray-300 rounded-md text-sm p-2 bg-white shadow-sm border focus:ring-indigo-500 focus:border-indigo-500"
                    >
                        <option value="">{t('allValidators') || 'All Validators'}</option>
                        {validators.map(v => (
                            <option key={v} value={v}>{v}</option>
                        ))}
                    </select>

                    {selectedIds.size > 0 && (
                        <>
                            <button
                                onClick={() => handleReverify(filteredResults.filter(r => selectedIds.has(r.id)))}
                                className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm text-sm font-medium"
                            >
                                <RefreshCw className="w-4 h-4 mr-2" />
                                {t('reverifySelected') || 'Re-verify'} ({selectedIds.size})
                            </button>
                            <button
                                onClick={() => {
                                    setIdsToDelete(Array.from(selectedIds));
                                    setIsDeleteOpen(true);
                                }}
                                className="flex items-center px-4 py-2 bg-white text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors shadow-sm text-sm font-medium"
                            >
                                <Trash2 className="w-4 h-4 mr-2" />
                                {t('delete')} ({selectedIds.size})
                            </button>
                        </>
                    )}
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left bg-white">
                        <thead className="bg-gray-50 border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-3 w-4">
                                    <input
                                        type="checkbox"
                                        checked={filteredResults.length > 0 && selectedIds.size === filteredResults.length}
                                        onChange={handleSelectAll}
                                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                </th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('secretLabel') || 'Secret'}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('accountId')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('identityLabel')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('validator')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('time')}</th>
                                <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                        <div className="flex justify-center items-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredResults.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                        {results.length === 0 ? (
                                            "No verified credentials found yet."
                                        ) : (
                                            t('noResultsMatchFilter') || "No results match filter."
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                filteredResults.map(r => (
                                    <tr key={r.id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-6 py-4">
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.has(r.id)}
                                                onChange={() => handleSelectOne(r.id)}
                                                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                            />
                                        </td>
                                        <td className="px-6 py-4">
                                            <MaskedSecret secret={r.secret} />
                                        </td>
                                        <td className="px-6 py-4 text-xs font-mono text-gray-600">{r.account_id}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-sm text-gray-900">{r.identity}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center px-2 py-1 rounded bg-gray-100 text-gray-700 text-xs font-mono border border-gray-200">
                                                {r.validator_id}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-xs text-gray-500 whitespace-nowrap">
                                            {new Date(r.validation_time).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => handleReverify([r])}
                                                    className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                                                    title={t('reverify') || "Re-verify"}
                                                >
                                                    <RefreshCw className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        setIdsToDelete([r.id]);
                                                        setIsDeleteOpen(true);
                                                    }}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                                    title={t('delete')}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <CredentialVerificationModal
                isOpen={isVerifyOpen}
                onClose={() => setIsVerifyOpen(false)}
                verificationItems={itemsToVerify}
                onVerificationComplete={onVerificationComplete}
            />

            <ConfirmDialog
                isOpen={isDeleteOpen}
                title={t('deleteCredentials') || 'Delete Credentials'}
                message={t('deleteCredentialsConfirm') || 'Are you sure you want to delete the selected credentials?'}
                onConfirm={() => handleDelete(idsToDelete)}
                onClose={() => setIsDeleteOpen(false)}
            />
        </div>
    );
};
export default ValidationResults;
