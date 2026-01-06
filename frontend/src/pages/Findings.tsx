import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Search, ChevronLeft, ChevronRight, Eye, Copy, Check, FileText, Trash2, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';

interface Finding {
    id: number;
    rule_id: string;
    description: string;
    severity: string;
    match: string;
    file_path: string;
    url: string;
    timestamp: number;
    source: string;
    status: string;
    organization_id?: number;
    context?: string;
}

interface Organization {
    id: number;
    name: string;
}

interface RuleStat {
    rule_id: string;
    count: number;
}

const Findings: React.FC = () => {
    const { t } = useI18n();
    const format = (key: string, vars?: Record<string, any>) => {
        const raw = t(key);
        if (!vars) return raw;
        return raw.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
    };
    const { success, error: toastError } = useToast();
    const [findings, setFindings] = useState<Finding[]>([]);
    const [loading, setLoading] = useState<boolean>(true);

    // Findings State
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);
    const [searchTerm, setSearchTerm] = useState('');
    const [severityFilter, setSeverityFilter] = useState('');
    const [sourceFilter, setSourceFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('new');
    const [ruleFilter, setRuleFilter] = useState('');
    const [orgFilter, setOrgFilter] = useState('');
    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [ruleStats, setRuleStats] = useState<RuleStat[]>([]);
    const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);
    const [copied, setCopied] = useState(false);

    // Delete State
    const [selectedFindings, setSelectedFindings] = useState<Set<number>>(new Set());
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [findingToDelete, setFindingToDelete] = useState<Finding | null>(null);
    const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
    const [isClearRuleOpen, setIsClearRuleOpen] = useState(false);
    const [ruleToClear, setRuleToClear] = useState<string | null>(null);

    const [totalItems, setTotalItems] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    // Verification State
    const [isVerifyOpen, setIsVerifyOpen] = useState(false);
    const [verifySecret, setVerifySecret] = useState('');
    const [verifyValidatorId, setVerifyValidatorId] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);
    const [verificationResult, setVerificationResult] = useState<any>(null);
    const [findingToVerify, setFindingToVerify] = useState<number | null>(null);
    const [availableValidators, setAvailableValidators] = useState<any[]>([]);

    useEffect(() => {
        axios.get('/api/validators/list').then(res => setAvailableValidators(res.data)).catch(console.error);
    }, []);

    const openVerifyModal = (finding?: Finding) => {
        if (finding) {
            setFindingToVerify(finding.id);
            setVerifySecret(finding.match);
            const rule = finding.rule_id.toLowerCase();
            const match = availableValidators.find(v => rule.includes(v.id.split('-')[0]));
            if (match) setVerifyValidatorId(match.id);
            else setVerifyValidatorId(availableValidators[0]?.id || '');
        } else {
            setFindingToVerify(null);
            setVerifyValidatorId(availableValidators[0]?.id || '');
        }
        setVerificationResult(null);
        setIsVerifyOpen(true);
    };

    const handleRunVerify = async () => {
        setIsVerifying(true);
        try {
            if (findingToVerify) {
                const res = await axios.post('/api/validators/verify', {
                    validator_id: verifyValidatorId,
                    secret: verifySecret,
                    finding_id: findingToVerify
                });
                setVerificationResult(res.data);
                if (res.data.is_valid) success(t('verificationSuccess') || 'Verified Successfully');
                else toastError(t('verificationFailed') || 'Verification Failed');
            } else {
                if (selectedFindings.size === 0) return;
                const toVerify = findings.filter(f => selectedFindings.has(f.id));
                let validCount = 0;
                const results = [];
                for (const f of toVerify) {
                    try {
                        const res = await axios.post('/api/validators/verify', {
                            validator_id: verifyValidatorId,
                            secret: f.match,
                            finding_id: f.id
                        });
                        if (res.data.is_valid) validCount++;
                        results.push({ id: f.id, res: res.data });
                    } catch (e) { console.error(e); }
                }
                setVerificationResult({ bulk: true, total: toVerify.length, valid: validCount });
                success(format('bulkVerificationComplete', { count: validCount, total: toVerify.length }) || `Bulk Verification: ${validCount} valid`);
            }
        } catch (e) {
            toastError(t('verificationError') || 'Error during verification');
        } finally {
            setIsVerifying(false);
        }
    };

    const fetchFindings = React.useCallback(async () => {
        setLoading(true);
        try {
            // Build query parameters
            const params = new URLSearchParams();
            params.append('skip', ((page - 1) * limit).toString());
            params.append('limit', limit.toString());

            if (searchTerm) params.append('search', searchTerm);
            if (severityFilter) params.append('severity', severityFilter);
            if (sourceFilter) params.append('source', sourceFilter);
            if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
            if (ruleFilter) params.append('rule_id', ruleFilter);
            if (orgFilter) params.append('organization_id', orgFilter);

            const findingsRes = await axios.get(`/api/findings?${params.toString()}`);
            if (findingsRes.data && findingsRes.data.items) {
                setFindings(findingsRes.data.items);
                setTotalItems(findingsRes.data.total);
                setTotalPages(findingsRes.data.pages);
            } else if (Array.isArray(findingsRes.data)) {
                // Fallback for backwards compatibility if needed, though we updated backend
                setFindings(findingsRes.data);
                setTotalItems(findingsRes.data.length);
                setTotalPages(1);
            }

            const statsRes = await axios.get('/api/findings/stats');
            setRuleStats(statsRes.data);
        } catch (error) {
            console.error('Error fetching findings:', error);
        } finally {
            setLoading(false);
        }
    }, [page, limit, searchTerm, severityFilter, sourceFilter, statusFilter, ruleFilter, orgFilter]);

    const fetchOrganizations = async () => {
        try {
            const res = await axios.get('/api/organizations/');
            setOrganizations(res.data);
        } catch (error) {
            console.error('Error fetching organizations:', error);
        }
    };

    useEffect(() => {
        fetchOrganizations();
    }, []);

    // Fetch findings whenever filters or pagination changes
    useEffect(() => {
        fetchFindings();
    }, [fetchFindings]);

    // Findings are already filtered and paginated by the API
    const paginatedFindings = findings;

    const copyToClipboard = async (text: string) => {
        try {
            // Try modern Clipboard API first
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
                return;
            }
        } catch (err) {
            console.warn('Clipboard API failed, trying fallback', err);
        }

        // Fallback method
        try {
            const textArea = document.createElement("textarea");
            textArea.value = text;

            // Ensure textArea is not visible but part of DOM
            textArea.style.position = "fixed";
            textArea.style.left = "-9999px";
            textArea.style.top = "0";
            textArea.setAttribute('readonly', '');
            document.body.appendChild(textArea);

            textArea.focus();
            textArea.select();

            const successful = document.execCommand('copy');
            document.body.removeChild(textArea);

            if (successful) {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            } else {
                toastError(t('cardCopyFailed'));
            }
        } catch (err) {
            console.error('Copy failed', err);
            toastError(t('cardCopyFailed'));
        }
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            const allIds = new Set(paginatedFindings.map(f => f.id));
            setSelectedFindings(allIds);
        } else {
            setSelectedFindings(new Set());
        }
    };

    const handleSelectFinding = (id: number) => {
        const newSelected = new Set(selectedFindings);
        if (newSelected.has(id)) {
            newSelected.delete(id);
        } else {
            newSelected.add(id);
        }
        setSelectedFindings(newSelected);
    };

    const handleDelete = async () => {
        if (!findingToDelete) return;
        try {
            await axios.delete(`/api/findings/${findingToDelete.id}`);
            success(t('findingDeleted'));
            setFindings(findings.filter(f => f.id !== findingToDelete.id));
            setIsDeleteOpen(false);
            setFindingToDelete(null);
        } catch (err) {
            toastError(t('failedToDeleteFinding'));
        }
    };

    const handleBulkDelete = async () => {
        try {
            await axios.delete('/api/findings/', { data: { ids: Array.from(selectedFindings) } });
            success(format('deletedFindings', { n: selectedFindings.size }));
            setFindings(findings.filter(f => !selectedFindings.has(f.id)));
            setSelectedFindings(new Set());
            setIsBulkDeleteOpen(false);
        } catch (err) {
            toastError(t('failedToDeleteFindings'));
        }
    };

    const handleClearRule = async () => {
        if (!ruleToClear) return;
        try {
            await axios.delete(`/api/findings/by-rule/${ruleToClear}`);
            success(format('clearedFindingsForRule', { rule: ruleToClear }));
            setFindings(findings.filter(f => f.rule_id !== ruleToClear));
            setRuleStats(ruleStats.filter(s => s.rule_id !== ruleToClear));
            setIsClearRuleOpen(false);
            setRuleToClear(null);
            if (ruleFilter === ruleToClear) {
                setRuleFilter('');
            }
        } catch (err) {
            toastError(t('failedToClearFindings'));
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <FileText className="w-8 h-8 text-indigo-600" />
                        {t('findingsTitle')}
                    </h1>
                    <p className="text-gray-500 mt-1">{t('reviewAndManageDetectedLeaks')}</p>
                </div>
                {selectedFindings.size > 0 && (
                    <div className="flex gap-2">
                        <button
                            onClick={() => openVerifyModal()}
                            className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
                        >
                            <ShieldCheck className="w-4 h-4 mr-2" />
                            {t('verifySelected') || 'Verify Selected'}
                        </button>
                        <button
                            onClick={() => setIsBulkDeleteOpen(true)}
                            className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors shadow-sm"
                        >
                            <Trash2 className="w-4 h-4 mr-2" />
                            {format('deleteSelected', { n: selectedFindings.size })}
                        </button>
                    </div>
                )}
            </div>

            {/* Rule Stats / Quick Filters */}
            <div className="mb-6">
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => { setRuleFilter(''); setPage(1); }}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border whitespace-nowrap ${ruleFilter === ''
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                            }`}
                    >
                        {t('allFindings')}
                    </button>
                    {ruleStats.map(stat => (
                        <div key={stat.rule_id} className="flex items-center">
                            <button
                                onClick={() => { setRuleFilter(stat.rule_id === ruleFilter ? '' : stat.rule_id); setPage(1); }}
                                className={`px-3 py-1.5 rounded-l-full text-xs font-medium transition-colors border-y border-l flex items-center gap-2 whitespace-nowrap ${ruleFilter === stat.rule_id
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                                    }`}
                            >
                                <span>{stat.rule_id}</span>
                                <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${ruleFilter === stat.rule_id ? 'bg-indigo-500 text-white' : 'bg-gray-100 text-gray-500'
                                    }`}>
                                    {stat.count}
                                </span>
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setRuleToClear(stat.rule_id);
                                    setIsClearRuleOpen(true);
                                }}
                                className={`px-2 py-1.5 rounded-r-full border-y border-r text-xs font-medium transition-colors flex items-center justify-center ${ruleFilter === stat.rule_id
                                    ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                    : 'bg-white text-gray-400 border-gray-200 hover:text-red-600 hover:bg-red-50 hover:border-red-200'
                                    }`}
                                title={t('clearRuleTooltip')}
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {/* Filters Toolbar */}
                <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder={t('searchFindings')}
                            value={searchTerm}
                            onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
                            className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        />
                    </div>

                    <select
                        value={severityFilter}
                        onChange={e => { setSeverityFilter(e.target.value); setPage(1); }}
                        className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                    >
                        <option value="">{t('allSeverities')}</option>
                        <option value="critical">{t('critical')}</option>
                        <option value="high">{t('high')}</option>
                        <option value="medium">{t('medium')}</option>
                        <option value="low">{t('low')}</option>
                    </select>

                    <select
                        value={sourceFilter}
                        onChange={e => { setSourceFilter(e.target.value); setPage(1); }}
                        className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                    >
                        <option value="">{t('allSources')}</option>
                        <option value="github">{t('github')}</option>
                        <option value="gitlab">{t('gitlab')}</option>
                        <option value="telegram">{t('telegram')}</option>
                        <option value="pypi">{t('pypi')}</option>
                        <option value="npm">{t('npm')}</option>
                        <option value="pastebin">{t('pastebin')}</option>
                    </select>

                    <select
                        value={statusFilter}
                        onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                        className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                    >
                        <option value="new">{t('newOnly')}</option>
                        <option value="all">{t('allStatuses')}</option>
                        <option value="false_positive">{t('falsePositives')}</option>
                        <option value="test_key">{t('testKeys')}</option>
                    </select>

                    <select
                        value={orgFilter}
                        onChange={e => { setOrgFilter(e.target.value); setPage(1); }}
                        className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                    >
                        <option value="">{t('allOrganizations')}</option>
                        {organizations.map(org => (
                            <option key={org.id} value={org.id}>{org.name}</option>
                        ))}
                    </select>
                </div>

                <div className="overflow-x-auto relative min-h-[400px]">
                    {loading && (
                        <div className="absolute inset-0 bg-white/60 z-10 flex items-center justify-center backdrop-blur-[1px]">
                            <div className="flex flex-col items-center">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mb-2"></div>
                                <span className="text-sm text-gray-500 font-medium">{t('loading')}</span>
                            </div>
                        </div>
                    )}
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 w-4">
                                    <input
                                        type="checkbox"
                                        checked={paginatedFindings.length > 0 && selectedFindings.size === paginatedFindings.length}
                                        onChange={handleSelectAll}
                                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('severity')}</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('ruleId')}</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('source')}</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('match')}</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">{t('actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {paginatedFindings.length === 0 ? (
                                <tr>
                                    <td className="px-6 py-12 text-center text-sm text-gray-500" colSpan={5}>
                                        {t('noFindingsMatchFilter')}
                                    </td>
                                </tr>
                            ) : (
                                paginatedFindings.map((finding, index) => (
                                    <tr key={index} className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <input
                                                type="checkbox"
                                                checked={selectedFindings.has(finding.id)}
                                                onChange={() => handleSelectFinding(finding.id)}
                                                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                            />
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2.5 py-0.5 inline-flex text-xs font-medium rounded-full 
                        ${finding.severity === 'high' || finding.severity === 'critical' ? 'bg-red-100 text-red-800' :
                                                    finding.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                                                {finding.severity}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">{finding.rule_id}</div>
                                            <div className="text-xs text-gray-500 truncate max-w-[200px]" title={finding.description}>{finding.description}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                                            <div className="flex items-center space-x-2">
                                                <span className="capitalize text-gray-700 bg-gray-100 px-2 py-0.5 rounded text-xs">{finding.source || t('unknown')}</span>
                                                {finding.url && (
                                                    <a href={finding.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-800 hover:underline text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                                                        {t('viewDetails')}
                                                    </a>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-500 font-mono">
                                            <div
                                                className="cursor-pointer hover:bg-gray-100 p-1.5 rounded truncate max-w-[250px] border border-transparent hover:border-gray-200 transition-all"
                                                onClick={() => setSelectedFinding(finding)}
                                                title="Click to view full match"
                                            >
                                                {finding.match}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <button
                                                onClick={() => setSelectedFinding(finding)}
                                                className="text-gray-400 hover:text-indigo-600 transition-colors mr-2"
                                            >
                                                <Eye className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => {
                                                    setFindingToDelete(finding);
                                                    setIsDeleteOpen(true);
                                                }}
                                                className="text-gray-400 hover:text-red-600 transition-colors"
                                            >
                                                <Trash2 className="w-5 h-5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="bg-gray-50 px-6 py-3 border-t border-gray-200 flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <span className="text-sm text-gray-500">
                            {format('showingEntries', { start: ((page - 1) * limit) + 1, end: Math.min(page * limit, totalItems), total: totalItems })}
                        </span>
                        <select
                            value={limit}
                            onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                            className="text-sm border-gray-200 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 bg-white py-1"
                        >
                            <option value={10}>10 per page</option>
                            <option value={20}>20 per page</option>
                            <option value={50}>50 per page</option>
                            <option value={100}>100 per page</option>
                        </select>
                    </div>
                    <div className="flex space-x-2">
                        <button
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            className="p-1.5 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronLeft className="w-5 h-5 text-gray-600" />
                        </button>
                        <button
                            onClick={() => setPage(p => p + 1)}
                            disabled={page >= totalPages}
                            className="p-1.5 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronRight className="w-5 h-5 text-gray-600" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Finding Detail Modal */}
            <Modal
                isOpen={!!selectedFinding}
                onClose={() => setSelectedFinding(null)}
                title={t('findingDetailsTitle')}
                maxWidth="max-w-3xl"
            >
                {selectedFinding && (
                    <div className="space-y-6">
                        {/* Header Badge & Description */}
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${selectedFinding.severity === 'high' || selectedFinding.severity === 'critical' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                    {selectedFinding.severity}
                                </span>
                            </div>
                            <p className="text-sm text-gray-500">{selectedFinding.description}</p>
                        </div>

                        <div className="grid grid-cols-3 gap-6">
                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('ruleId')}</label>
                                <div className="text-sm font-mono text-gray-900 mt-1 bg-gray-50 px-2 py-1 rounded inline-block border border-gray-200">{selectedFinding.rule_id}</div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('source')}</label>
                                <div className="text-sm text-gray-900 mt-1 flex items-center gap-2">
                                    <span className="capitalize font-medium">{selectedFinding.source || t('unknown')}</span>
                                    {selectedFinding.url && (
                                        <a href={selectedFinding.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline text-xs flex items-center gap-1">
                                            {t('externalLink')} <ChevronRight className="w-3 h-3" />
                                        </a>
                                    )}
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('findingTime')}</label>
                                <div className="text-sm text-gray-900 mt-1">
                                    {new Date(selectedFinding.timestamp * 1000).toLocaleString()}
                                </div>
                            </div>
                            <div className="col-span-3">
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('filePathContext')}</label>
                                <div className="text-sm font-mono text-gray-700 mt-1 break-all bg-gray-50 p-3 rounded-lg border border-gray-200">
                                    {selectedFinding.file_path || 'N/A'}
                                </div>
                            </div>
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('matchedContent')}</label>
                                <button
                                    onClick={() => copyToClipboard(selectedFinding.match)}
                                    className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
                                >
                                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copied ? t('copied') : t('copy')}
                                </button>
                            </div>
                            <div className="bg-slate-900 rounded-lg p-4 overflow-x-auto shadow-inner">
                                <pre className="text-sm font-mono text-green-400 whitespace-pre-wrap break-all leading-relaxed">
                                    {selectedFinding.match}
                                </pre>
                            </div>
                        </div>

                        {selectedFinding.context && (
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('contextLabel')}</label>
                                </div>
                                <div className="bg-slate-50 rounded-lg p-4 border border-gray-200">
                                    <pre className="text-sm font-mono text-gray-700 whitespace-pre-wrap break-all leading-relaxed">
                                        {selectedFinding.context}
                                    </pre>
                                </div>
                            </div>
                        )}

                        <div className="flex justify-between items-center pt-6 border-t border-gray-100">
                            <div className="flex gap-3">
                                <button
                                    onClick={async () => {
                                        if (!selectedFinding) return;
                                        try {
                                            await axios.patch(`/api/findings/${selectedFinding.id}`, { status: 'false_positive' });
                                            setFindings(findings.map(f => f.id === selectedFinding.id ? { ...f, status: 'false_positive' } : f));
                                            setSelectedFinding({ ...selectedFinding, status: 'false_positive' });
                                            success(t('markedFalsePositive'));
                                        } catch (e) {
                                            console.error(e);
                                            toastError(t('failedToUpdateStatus'));
                                        }
                                    }}
                                    className="px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-lg transition-all shadow-sm"
                                >
                                    {t('markFalsePositive')}
                                </button>
                                <button
                                    onClick={async () => {
                                        if (!selectedFinding) return;
                                        try {
                                            await axios.patch(`/api/findings/${selectedFinding.id}`, { status: 'test_key' });
                                            setFindings(findings.map(f => f.id === selectedFinding.id ? { ...f, status: 'test_key' } : f));
                                            setSelectedFinding({ ...selectedFinding, status: 'test_key' });
                                            success(t('markedTestKey'));
                                        } catch (e) {
                                            console.error(e);
                                            toastError(t('failedToUpdateStatus'));
                                        }
                                    }}
                                    className="px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-lg transition-all shadow-sm"
                                >
                                    {t('markTestKey')}
                                </button>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => {
                                        if (selectedFinding) openVerifyModal(selectedFinding);
                                    }}
                                    className="px-4 py-2 bg-indigo-50 text-indigo-700 rounded-lg text-sm font-medium hover:bg-indigo-100 transition-all flex items-center gap-2"
                                >
                                    <ShieldCheck className="w-4 h-4" />
                                    {t('verify') || 'Verify'}
                                </button>
                                <button
                                    onClick={() => setSelectedFinding(null)}
                                    className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm shadow-indigo-200 transition-all"
                                >
                                    {t('close')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal
                isOpen={isVerifyOpen}
                onClose={() => setIsVerifyOpen(false)}
                title={findingToVerify ? (t('verifyCredential') || 'Verify Credential') : (t('bulkVerify') || 'Bulk Verify')}
                maxWidth="max-w-xl"
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">{t('selectValidator') || 'Select Validator'}</label>
                        <select
                            className="w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm p-2 border"
                            value={verifyValidatorId}
                            onChange={(e) => setVerifyValidatorId(e.target.value)}
                        >
                            <option value="">{t('selectValidator') || 'Select Validator'}</option>
                            {availableValidators.map(v => (
                                <option key={v.id} value={v.id}>{v.name}</option>
                            ))}
                        </select>
                    </div>

                    {findingToVerify && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('credentialSecret') || 'Credential Secret'}</label>
                            <textarea
                                className="w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm font-mono h-24 p-2 border"
                                value={verifySecret}
                                onChange={(e) => setVerifySecret(e.target.value)}
                            />
                        </div>
                    )}

                    {!findingToVerify && (
                        <p className="text-sm text-gray-500">
                            {format('verifySelectedCount', { n: selectedFindings.size }) || `Ready to verify ${selectedFindings.size} items.`}
                        </p>
                    )}

                    {verificationResult && (
                        <div className={`p-4 rounded-md ${verificationResult.is_valid || (verificationResult.bulk && verificationResult.valid > 0) ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                            {verificationResult.bulk ? (
                                <div>
                                    <p className="font-medium">Bulk Verification Complete</p>
                                    <p>Valid: {verificationResult.valid} / {verificationResult.total}</p>
                                </div>
                            ) : (
                                <div>
                                    <p className="font-medium flex items-center gap-2">
                                        {verificationResult.is_valid ? <Check className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                                        {verificationResult.is_valid ? 'Valid Credential' : 'Invalid Credential'}
                                    </p>
                                    {verificationResult.identity && <p className="text-sm mt-1">Identity: {verificationResult.identity}</p>}
                                    {!verificationResult.is_valid && verificationResult.raw_response && (
                                        <p className="text-xs mt-1 font-mono">{verificationResult.raw_response}</p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex justify-end gap-3 mt-6">
                        <button
                            onClick={() => setIsVerifyOpen(false)}
                            className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                        >
                            {t('cancel')}
                        </button>
                        <button
                            onClick={handleRunVerify}
                            disabled={isVerifying || !verifyValidatorId}
                            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                        >
                            {isVerifying && <div className="animate-spin mr-2 h-4 w-4 border-2 border-white border-t-transparent rounded-full" />}
                            {t('verify') || 'Verify'}
                        </button>
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                isOpen={isDeleteOpen}
                onClose={() => setIsDeleteOpen(false)}
                onConfirm={handleDelete}
                title={t('deleteFindingTitle')}
                message={t('deleteFindingMessage')}
                type="danger"
            />

            <ConfirmDialog
                isOpen={isBulkDeleteOpen}
                onClose={() => setIsBulkDeleteOpen(false)}
                onConfirm={handleBulkDelete}
                title={t('deleteSelectedFindingsTitle')}
                message={format('deleteSelectedFindingsMessage', { n: selectedFindings.size })}
                type="danger"
            />

            <ConfirmDialog
                isOpen={isClearRuleOpen}
                onClose={() => setIsClearRuleOpen(false)}
                onConfirm={handleClearRule}
                title={format('clearRuleTitle', { rule: ruleToClear })}
                message={format('clearRuleMessage', { rule: ruleToClear })}
                type="danger"
            />
        </div>
    );
};

export default Findings;
