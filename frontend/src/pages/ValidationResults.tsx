import { useState, useEffect } from 'react';
import axios from 'axios';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';
import { ShieldCheck, Copy, Trash2, RefreshCw, Eye, EyeOff, Info } from 'lucide-react';
import CredentialVerificationModal from '../components/CredentialVerificationModal';
import ValidationDetailsModal from '../components/ValidationDetailsModal';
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

    if (!secret) return <span className="text-gray-400 italic">N/A</span>;

    return (
        <div className="flex items-center gap-2 group">
            <div className="font-mono text-xs bg-gray-50 px-2 py-1 rounded border border-gray-200 max-w-[200px] truncate">
                {visible ? secret : '•'.repeat(24)}
                {/* Note: User asked for just secret value. We keep mask for security UI standard but default to masked */}
            </div>
            <button onClick={() => setVisible(!visible)} className="text-gray-400 hover:text-indigo-600 transition-colors">
                {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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

    // Details Modal
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState<FindingValidation | null>(null);

    // Copy State (local to actions if needed, or global toast)
    // We'll use a simple transient state or just toast for copy feedback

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
            secret: i.secret || '',
            validatorId: i.validator_id
        })).filter(i => i.secret);

        if (verifyItems.length === 0) {
            error(t('noSecretsToVerify') || 'No secrets available to verify');
            return;
        }

        setItemsToVerify(verifyItems);
        setIsVerifyOpen(true);
    };

    const handleViewDetails = (item: FindingValidation) => {
        setSelectedItem(item);
        setIsDetailsOpen(true);
    };

    const handleCopySecret = async (secret: string) => {
        // Try modern API first
        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(secret);
                success(t('copiedToClipboard') || "Secret copied to clipboard");
                return;
            } catch (e) {
                console.warn("Clipboard API failed, trying fallback", e);
            }
        }

        // Fallback for non-secure contexts or failed API calls
        try {
            const textArea = document.createElement("textarea");
            textArea.value = secret;

            // Ensure it's not visible but part of DOM
            textArea.style.top = "0";
            textArea.style.left = "0";
            textArea.style.position = "fixed";
            textArea.style.opacity = "0";

            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();

            const successful = document.execCommand('copy');
            document.body.removeChild(textArea);

            if (successful) {
                success(t('copiedToClipboard') || "Secret copied to clipboard");
            } else {
                throw new Error("Fallback copy failed");
            }
        } catch (e) {
            console.error("Copy failed", e);
            error(t('copyFailed') || "Failed to copy secret");
        }
    };

    const onVerificationComplete = async (result: any) => {
        try {
            const isSingle = !Array.isArray(result.items);
            if (isSingle) {
                const isValid = result.is_valid;
                const item = itemsToVerify[0];
                if (!isValid) {
                    await axios.delete(`/api/validators/results/${item.id}`);
                    success(t('credentialInvalidDeleted') || 'Credential expired and deleted');
                    setResults(prev => prev.filter(r => r.id !== item.id));
                } else {
                    await axios.delete(`/api/validators/results/${item.id}`);
                    fetchResults();
                    success(t('credentialReverified') || 'Re-verified successfully');
                }
                setIsVerifyOpen(false);
            } else {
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
                                {/* REORDERED columns per request: Identity, Validator, Secret, Actions */}
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('identityLabel')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('validator')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('secretLabel') || 'Secret'}</th>
                                <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                                        <div className="flex justify-center items-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredResults.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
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
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-sm text-gray-900">{r.identity}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center px-2 py-1 rounded bg-gray-100 text-gray-700 text-xs font-mono border border-gray-200">
                                                {r.validator_id}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <MaskedSecret secret={r.secret} />
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => handleCopySecret(r.secret || "")}
                                                    className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                                                    title={t('copySecret') || "Copy Secret"}
                                                >
                                                    <Copy className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleViewDetails(r)}
                                                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                    title={t('viewDetails') || "View Details"}
                                                >
                                                    <Info className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleReverify([r])}
                                                    className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-md transition-colors"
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

            <ValidationDetailsModal
                isOpen={isDetailsOpen}
                onClose={() => setIsDetailsOpen(false)}
                item={selectedItem}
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
