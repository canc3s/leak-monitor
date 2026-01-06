import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Search, RefreshCw, Shield, Plus, Edit2, Trash2, Save, ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';

interface Rule {
    id: string;
    description: string;
    severity: string;
    source: string;
    is_enabled: boolean;
    regex: string;
    keywords: string[]; // Added keywords to the Rule interface
    save_context?: boolean;
}

const Rules: React.FC = () => {
    const { t } = useI18n();
    const { success, error: toastError } = useToast();
    const [rules, setRules] = useState<Rule[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [syncing, setSyncing] = useState<boolean>(false);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [enabledFilter, setEnabledFilter] = useState<string>('all');
    const [contextFilter, setContextFilter] = useState<string>('all');

    // Confirm Dialog State
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    // Pagination State
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingRule, setEditingRule] = useState<Rule | null>(null);
    const [formData, setFormData] = useState<Partial<Rule>>({
        id: '',
        description: '',
        regex: '',
        keywords: [],
        severity: 'medium',
        is_enabled: true,
        save_context: false
    });

    // Regex Tester State
    const [testString, setTestString] = useState('');
    const [testResult, setTestResult] = useState<{ match: boolean; output: string } | null>(null);

    const testRegex = () => {
        if (!formData.regex || !testString) return;
        try {
            const re = new RegExp(formData.regex, 'gim');
            const match = re.exec(testString);
            if (match) {
                setTestResult({ match: true, output: `Match found: "${match[0]}"` });
            } else {
                setTestResult({ match: false, output: 'No match found.' });
            }
        } catch (e) {
            setTestResult({ match: false, output: 'Invalid Regex' });
        }
    };

    const fetchRules = async () => {
        try {
            setLoading(true);
            // Fetch all rules (backend defaults to 10000 limit)
            const res = await axios.get('/api/rules');
            setRules(res.data);
        } catch (error) {
            console.error('Error fetching rules:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRules();
    }, []);

    const handleSync = async () => {
        setSyncing(true);
        try {
            const res = await axios.post('/api/rules/sync');
            const { detected, added } = res.data;
            success(`Sync Successful!\n\n- Detected Rules: ${detected}\n- New Rules Added: ${added}`);
            await fetchRules();
        } catch (error) {
            console.error('Sync failed:', error);
            toastError('Sync failed');
        } finally {
            setSyncing(false);
        }
    };

    const toggleRule = async (rule: Rule) => {
        try {
            await axios.put(`/api/rules/${rule.id}`, {
                ...rule,
                is_enabled: !rule.is_enabled
            });
            fetchRules();
        } catch (error) {
            console.error('Failed to toggle rule:', error);
        }
    };

    const handleDeleteClick = (id: string) => {
        setDeleteId(id);
        setIsConfirmOpen(true);
    };

    const confirmDelete = async () => {
        if (!deleteId) return;
        try {
            await axios.delete(`/api/rules/${deleteId}`);
            success('Rule deleted successfully');
            fetchRules();
        } catch (error) {
            toastError(t('failedToDeleteRule'));
        }
    };

    const handleSave = async () => {
        try {
            if (editingRule) {
                await axios.put(`/api/rules/${editingRule.id}`, formData);
            } else {
                await axios.post('/api/rules', formData);
            }
            setIsModalOpen(false);
            setEditingRule(null);
            setEditingRule(null);
            setFormData({ id: '', description: '', regex: '', keywords: [], severity: 'medium', is_enabled: true, save_context: false });
            fetchRules();
            success('Rule saved successfully');
        } catch (error) {
            toastError(t('failedToSaveRule'));
        }
    };

    const openCreateModal = () => {
        setEditingRule(null);
        setFormData({ id: '', description: '', regex: '', keywords: [], severity: 'medium', is_enabled: true, save_context: false });
        setIsModalOpen(true);
    };

    const openEditModal = (rule: Rule) => {
        setEditingRule(rule);
        setFormData(rule);
        setIsModalOpen(true);
    };

    const filteredRules = rules.filter(rule => {
        const matchesSearch = rule.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (rule.description && rule.description.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesEnabled = enabledFilter === 'all'
            ? true
            : enabledFilter === 'enabled' ? rule.is_enabled : !rule.is_enabled;

        const matchesContext = contextFilter === 'all'
            ? true
            : contextFilter === 'with_context' ? rule.save_context : !rule.save_context;

        return matchesSearch && matchesEnabled && matchesContext;
    });

    // Client-side Pagination
    const totalItems = filteredRules.length;
    const totalPages = Math.ceil(totalItems / limit);
    const paginatedRules = filteredRules.slice((page - 1) * limit, page * limit);

    // Reset page when search or filters change
    useEffect(() => {
        setPage(1);
    }, [searchTerm, enabledFilter, contextFilter]);

    if (loading) return <div className="text-slate-400">{t('loadingRules')}</div>;

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">{t('ruleManagement')}</h1>
                    <p className="text-slate-500 mt-1">{t('configureDetectionPatternsAndPolicies')}</p>
                </div>

                <div className="flex items-center space-x-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                            type="text"
                            placeholder={t('searchRules')}
                            className="pl-10 pr-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 w-64 shadow-sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <select
                        value={enabledFilter}
                        onChange={(e) => setEnabledFilter(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm"
                    >
                        <option value="all">{t('allStatus') || 'All Status'}</option>
                        <option value="enabled">{t('enabled') || 'Enabled'}</option>
                        <option value="disabled">{t('disabled') || 'Disabled'}</option>
                    </select>

                    <select
                        value={contextFilter}
                        onChange={(e) => setContextFilter(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm"
                    >
                        <option value="all">{t('allContext') || 'All Context'}</option>
                        <option value="with_context">{t('withContext') || 'With Context'}</option>
                        <option value="without_context">{t('withoutContext') || 'Without Context'}</option>
                    </select>

                    <button
                        onClick={handleSync}
                        disabled={syncing}
                        className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium text-white transition-all
                            ${syncing
                                ? 'bg-indigo-500/50 cursor-not-allowed'
                                : 'bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-500/20'}`}
                    >
                        <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                        <span>{syncing ? t('syncing') : t('syncRules')}</span>
                    </button>
                    <button
                        onClick={openCreateModal}
                        className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        <span>{t('createRule')}</span>
                    </button>
                </div>
            </div>

            <div className="glass-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-medium">
                            <tr>
                                <th className="px-6 py-4">{t('ruleID')}</th>
                                <th className="px-6 py-4">{t('severity')}</th>
                                <th className="px-6 py-4">{t('source')}</th>
                                <th className="px-6 py-4">{t('status')}</th>
                                <th className="px-6 py-4 text-right">{t('actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {paginatedRules.map((rule) => (
                                <tr key={rule.id} className="hover:bg-slate-50 transition-colors group">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center space-x-3">
                                            <div className="p-2 rounded bg-slate-100 text-slate-500 group-hover:text-indigo-600 transition-colors">
                                                <Shield className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-medium text-slate-900">{rule.id}</div>
                                                <div className="text-xs text-slate-500 truncate max-w-xs">{rule.description}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${rule.severity === 'high' || rule.severity === 'critical'
                                            ? 'bg-red-500/10 text-red-400 border-red-500/20'
                                            : rule.severity === 'medium'
                                                ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
                                                : 'bg-green-50 text-green-700 border-green-200'
                                            }`}>
                                            {rule.severity}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-500 text-sm">
                                        {rule.source}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center space-x-2">
                                            <div className={`w-1.5 h-1.5 rounded-full ${rule.is_enabled ? 'bg-green-500' : 'bg-slate-400'}`} />
                                            <span className={`text-sm ${rule.is_enabled ? 'text-green-600' : 'text-slate-400'}`}>
                                                {rule.is_enabled ? 'Active' : 'Disabled'}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end space-x-3">
                                            <button
                                                onClick={() => toggleRule(rule)}
                                                className={`text-sm font-medium transition-colors ${rule.is_enabled
                                                    ? 'text-red-500 hover:text-red-700'
                                                    : 'text-green-600 hover:text-green-700'
                                                    }`}
                                            >
                                                {rule.is_enabled ? 'Disable' : 'Enable'}
                                            </button>
                                            <button
                                                onClick={() => openEditModal(rule)}
                                                className="text-slate-400 hover:text-indigo-600 transition-colors"
                                            >
                                                <Edit2 className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteClick(rule.id)}
                                                className="text-slate-400 hover:text-red-600 transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls */}
                <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <span className="text-sm text-slate-500">
                            Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, totalItems)} of {totalItems} rules
                        </span>
                        <select
                            value={limit}
                            onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                            className="text-sm border-slate-200 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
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
                            className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronLeft className="w-5 h-5 text-slate-600" />
                        </button>
                        <button
                            onClick={() => setPage(p => p + 1)}
                            disabled={page >= totalPages}
                            className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronRight className="w-5 h-5 text-slate-600" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={editingRule ? t('editRule') : t('newRule')}
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">{t('ruleID')}</label>
                        <input
                            type="text"
                            disabled={!!editingRule}
                            value={formData.id}
                            onChange={e => setFormData({ ...formData, id: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-slate-100"
                            placeholder={t('nameExamplePlaceholder')}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">{t('description')}</label>
                        <input
                            type="text"
                            value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">{t('regex')}</label>
                        <textarea
                            value={formData.regex}
                            onChange={e => setFormData({ ...formData, regex: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-mono text-sm h-24"
                            placeholder={t('regexPlaceholder')}
                        />
                    </div>

                    {/* Regex Tester */}
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3">
                        <h3 className="text-sm font-medium text-slate-700">{t('testRegex')}</h3>
                        <div className="flex space-x-2">
                            <input
                                type="text"
                                value={testString}
                                onChange={e => setTestString(e.target.value)}
                                placeholder={t('testStringPlaceholder')}
                                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                            />
                            <button
                                onClick={testRegex}
                                className="px-3 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm hover:bg-slate-300 transition-colors"
                            >
                                {t('test')}
                            </button>
                        </div>
                        {testResult && (
                            <div className={`text-sm p-2 rounded ${testResult.match ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                {testResult.output}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">{t('keywordsHint')}</label>
                            <input
                                type="text"
                                value={formData.keywords?.join(', ')}
                                onChange={e => setFormData({ ...formData, keywords: e.target.value.split(',').map(k => k.trim()).filter(k => k) })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">{t('severity')}</label>
                            <select
                                value={formData.severity}
                                onChange={e => setFormData({ ...formData, severity: e.target.value as any })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                            >
                                <option value="low">{t('low')}</option>
                                <option value="medium">{t('medium')}</option>
                                <option value="high">{t('high')}</option>
                                <option value="critical">{t('critical')}</option>
                            </select>

                        </div>
                    </div>

                    <div className="flex items-center space-x-2">
                        <input
                            type="checkbox"
                            id="save_context"
                            checked={formData.save_context || false}
                            onChange={e => setFormData({ ...formData, save_context: e.target.checked })}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <label htmlFor="save_context" className="text-sm font-medium text-slate-700">
                            {t('saveContext')}
                        </label>
                    </div>

                    <div className="flex justify-end space-x-3 pt-6 border-t border-slate-100 mt-6">
                        <button
                            onClick={() => setIsModalOpen(false)}
                            className="px-4 py-2 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors"
                        >
                            {t('cancel')}
                        </button>
                        <button
                            onClick={handleSave}
                            className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                        >
                            <Save className="w-4 h-4" />
                            <span>{t('save')}</span>
                        </button>
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={confirmDelete}
                title={t('deleteRuleTitle')}
                message={t('areYouSureYouWantToDeleteThisRule')}
                confirmText={t('delete')}
                type="danger"
            />
        </div >
    );
};

export default Rules;
