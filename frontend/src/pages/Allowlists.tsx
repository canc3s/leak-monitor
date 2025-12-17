import React, { useState, useEffect } from 'react';
import { Plus, Search, Trash2, Edit2, ShieldCheck, ShieldAlert, FileText, Ban, ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';

interface Allowlist {
    id: number;
    type: 'path' | 'regex' | 'stopword';
    value: string;
    rule_id?: string;
    description: string;
    is_enabled: boolean;
    created_at: string;
    updated_at: string;
}

interface Rule {
    id: string;
    description: string;
}

const Allowlists: React.FC = () => {
    const { t } = useI18n();
    const [allowlists, setAllowlists] = useState<Allowlist[]>([]);
    const [rules, setRules] = useState<Rule[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [currentAllowlist, setCurrentAllowlist] = useState<Partial<Allowlist>>({
        type: 'path',
        value: '',
        rule_id: undefined,
        description: '',
        is_enabled: true
    });
    const { success, error } = useToast();

    const format = (key: string, vars?: Record<string, any>) => {
        const raw = t(key);
        if (!vars) return raw;
        return raw.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
    };

    // Pagination State
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);

    const fetchAllowlists = async () => {
        try {
            const response = await fetch('/api/allowlists/');
            if (response.ok) {
                const data = await response.json();
                setAllowlists(data);
            } else {
                error(t('failedToFetchAllowlists'));
            }
        } catch (err) {
            error(t('failedToFetchAllowlists'));
        } finally {
            setLoading(false);
        }
    };

    const fetchRules = async () => {
        try {
            const response = await fetch('/api/rules');
            if (response.ok) {
                const data = await response.json();
                setRules(data);
            }
        } catch (err) {
            console.error('Failed to fetch rules for autocomplete');
        }
    };

    useEffect(() => {
        fetchAllowlists();
        fetchRules();
    }, []);

    const handleSave = async () => {
        try {
            const url = currentAllowlist.id
                ? `/api/allowlists/${currentAllowlist.id}`
                : '/api/allowlists/';

            const method = currentAllowlist.id ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(currentAllowlist),
            });

            if (response.ok) {
                success(currentAllowlist.id ? t('allowlistUpdated') : t('allowlistCreated'));
                setIsModalOpen(false);
                fetchAllowlists();
            } else {
                error(t('failedToSaveAllowlist'));
            }
        } catch (err) {
            error(t('failedToSaveAllowlist'));
        }
    };

    const handleDelete = async () => {
        if (!currentAllowlist.id) return;

        try {
            const response = await fetch(`/api/allowlists/${currentAllowlist.id}`, {
                method: 'DELETE',
            });

            if (response.ok) {
                success(t('allowlistDeleted'));
                setIsDeleteOpen(false);
                fetchAllowlists();
            } else {
                error(t('failedToDeleteAllowlist'));
            }
        } catch (err) {
            error(t('failedToDeleteAllowlist'));
        }
    };

    const toggleEnabled = async (allowlist: Allowlist) => {
        try {
            const response = await fetch(`/api/allowlists/${allowlist.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_enabled: !allowlist.is_enabled }),
            });

            if (response.ok) {
                success(allowlist.is_enabled ? t('allowlistDisabled') : t('allowlistEnabled'));
                fetchAllowlists();
            } else {
                error(t('failedToUpdateStatus'));
            }
        } catch (err) {
            error(t('failedToUpdateStatus'));
        }
    };

    const filteredAllowlists = allowlists.filter(item => {
        const matchesSearch = item.value.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.rule_id && item.rule_id.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesType = typeFilter === 'all' || item.type === typeFilter;
        return matchesSearch && matchesType;
    });

    // Client-side Pagination
    const totalItems = filteredAllowlists.length;
    const totalPages = Math.ceil(totalItems / limit);
    const paginatedAllowlists = filteredAllowlists.slice((page - 1) * limit, page * limit);

    // Reset page when search or filters change
    useEffect(() => {
        setPage(1);
    }, [searchTerm, typeFilter]);

    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'path': return <FileText className="w-4 h-4 text-blue-500" />;
            case 'regex': return <ShieldCheck className="w-4 h-4 text-green-500" />;
            case 'stopword': return <Ban className="w-4 h-4 text-red-500" />;
            default: return <ShieldAlert className="w-4 h-4 text-slate-400" />;
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">{t('allowlistsTitle')}</h1>
                    <p className="text-slate-500 mt-1">{t('manageAllowlistsDesc')}</p>
                </div>
                <div className="flex items-center space-x-3">
                    <button
                        onClick={() => {
                            setCurrentAllowlist({ type: 'path', value: '', rule_id: undefined, description: '', is_enabled: true });
                            setIsModalOpen(true);
                        }}
                        className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        {t('addAllowlist')}
                    </button>
                </div>
            </div>

            <div className="flex gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input
                        type="text"
                        placeholder={t('searchAllowlistsPlaceholder')}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm"
                    />
                </div>
                <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm"
                >
                    <option value="all">{t('allTypes')}</option>
                    <option value="path">{t('paths')}</option>
                    <option value="regex">{t('regexes')}</option>
                    <option value="stopword">{t('stopwords')}</option>
                </select>
            </div>

            <div className="glass-card overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-medium">
                        <tr>
                            <th className="px-6 py-4">{t('typeLabel')}</th>
                            <th className="px-6 py-4">{t('scopeLabel')}</th>
                            <th className="px-6 py-4">{t('valueLabel')}</th>
                            <th className="px-6 py-4">{t('descriptionLabel')}</th>
                            <th className="px-6 py-4">{t('statusLabel')}</th>
                            <th className="px-6 py-4 text-right">{t('actions')}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {loading ? (
                            <tr>
                                <td colSpan={6} className="p-8 text-center text-slate-500">{t('loading')}</td>
                            </tr>
                        ) : filteredAllowlists.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="p-8 text-center text-slate-500">{t('noAllowlistsFound')}</td>
                            </tr>
                        ) : (
                            paginatedAllowlists.map((item) => (
                                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            {getTypeIcon(item.type)}
                                            <span className="capitalize text-slate-700 font-medium">{t(item.type === 'path' ? 'paths' : item.type === 'regex' ? 'regexes' : 'stopwords')}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {item.rule_id ? (
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                                {t('ruleLabel')}: {item.rule_id}
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                                {t('globalLabel')}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <code className="px-2 py-1 bg-slate-100 border border-slate-200 rounded text-sm text-indigo-600 font-mono">
                                            {item.value}
                                        </code>
                                    </td>
                                    <td className="px-6 py-4 text-slate-600">{item.description}</td>
                                    <td className="px-6 py-4">
                                        <button
                                            onClick={() => toggleEnabled(item)}
                                            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${item.is_enabled
                                                ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                                }`}
                                        >
                                            <div className={`w-1.5 h-1.5 rounded-full ${item.is_enabled ? 'bg-green-500' : 'bg-slate-400'}`} />
                                            <span>{item.is_enabled ? t('enabled') : t('disabled')}</span>
                                        </button>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => {
                                                    setCurrentAllowlist(item);
                                                    setIsModalOpen(true);
                                                }}
                                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                                title={t('edit')}
                                            >
                                                <Edit2 className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => {
                                                    setCurrentAllowlist(item);
                                                    setIsDeleteOpen(true);
                                                }}
                                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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

            {/* Pagination Controls */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between rounded-b-xl">
                <div className="flex items-center space-x-4">
                    <span className="text-sm text-slate-500">
                        {format('showingEntries', { start: ((page - 1) * limit) + 1, end: Math.min(page * limit, totalItems), total: totalItems })}
                    </span>
                    <select
                        value={limit}
                        onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                        className="text-sm border-slate-200 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
                    >
                        <option value={10}>{format('perPage', { n: 10 })}</option>
                        <option value={20}>{format('perPage', { n: 20 })}</option>
                        <option value={50}>{format('perPage', { n: 50 })}</option>
                        <option value={100}>{format('perPage', { n: 100 })}</option>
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

            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={currentAllowlist.id ? t('editAllowlist') : t('newAllowlist')}
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">{t('typeLabel')}</label>
                        <select
                            value={currentAllowlist.type}
                            onChange={(e) => setCurrentAllowlist({ ...currentAllowlist, type: e.target.value as any })}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                        >
                            <option value="path">{t('pathLabel')}</option>
                            <option value="regex">{t('regexLabel')}</option>
                            <option value="stopword">{t('stopwordLabel')}</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">{t('scopeLabel')}</label>
                        <select
                            value={currentAllowlist.rule_id ? 'rule' : 'global'}
                            onChange={(e) => {
                                if (e.target.value === 'global') {
                                    setCurrentAllowlist({ ...currentAllowlist, rule_id: undefined });
                                } else {
                                    // If switching to rule, we need a rule ID. For now, leave empty or prompt.
                                    // Ideally we should have a dropdown of rules.
                                    // For simplicity, let's just set it to empty string if it was undefined
                                    setCurrentAllowlist({ ...currentAllowlist, rule_id: currentAllowlist.rule_id || '' });
                                }
                            }}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 mb-2"
                        >
                            <option value="global">{t('scopeGlobal')}</option>
                            <option value="rule">{t('scopeRule')}</option>
                        </select>
                        {currentAllowlist.rule_id !== undefined && (
                            <>
                                <input
                                    type="text"
                                    list="rule-suggestions"
                                    value={currentAllowlist.rule_id || ''}
                                    onChange={(e) => setCurrentAllowlist({ ...currentAllowlist, rule_id: e.target.value })}
                                    placeholder={t('enterRuleIdPlaceholder')}
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                                />
                                <datalist id="rule-suggestions">
                                    {rules.map(rule => (
                                        <option key={rule.id} value={rule.id} />
                                    ))}
                                </datalist>
                            </>
                        )}
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">{t('valueLabel')}</label>
                        <input
                            type="text"
                            value={currentAllowlist.value}
                            onChange={(e) => setCurrentAllowlist({ ...currentAllowlist, value: e.target.value })}
                            placeholder={currentAllowlist.type === 'path' ? t('valuePlaceholderPath') : t('valuePlaceholderPatternOrWord')}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">{t('descriptionLabel')}</label>
                        <textarea
                            value={currentAllowlist.description}
                            onChange={(e) => setCurrentAllowlist({ ...currentAllowlist, description: e.target.value })}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 h-24 resize-none"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="isEnabled"
                            checked={currentAllowlist.is_enabled}
                            onChange={(e) => setCurrentAllowlist({ ...currentAllowlist, is_enabled: e.target.checked })}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <label htmlFor="isEnabled" className="text-sm text-slate-700">{t('enableThisAllowlist')}</label>
                    </div>
                    <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-slate-100">
                        <button
                            onClick={() => setIsModalOpen(false)}
                            className="px-4 py-2 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors"
                        >
                            {t('cancel')}
                        </button>
                        <button
                            onClick={handleSave}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                        >
                            {t('save')}
                        </button>
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                isOpen={isDeleteOpen}
                onClose={() => setIsDeleteOpen(false)}
                onConfirm={handleDelete}
                title={t('deleteAllowlistTitle')}
                message={t('deleteAllowlistMessage')}
                type="danger"
            />
        </div>
    );
};

export default Allowlists;
