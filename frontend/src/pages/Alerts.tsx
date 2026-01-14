import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Trash2, Edit2, Bell, Play } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';

interface AlertConfig {
    id: number;
    name: string;
    provider: string;
    enabled: boolean;
    config: any;
    filters: any;
    template: string;
}

interface Organization {
    id: number;
    name: string;
}



export default function Alerts() {
    const { t } = useI18n();
    const { success, error: toastError } = useToast();
    const [alerts, setAlerts] = useState<AlertConfig[]>([]);
    const [organizations, setOrganizations] = useState<Organization[]>([]);

    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingAlert, setEditingAlert] = useState<AlertConfig | null>(null);

    // Confirm Dialog State
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    // Form State
    const [name, setName] = useState('');
    const [provider, setProvider] = useState('webhook');
    const [enabled, setEnabled] = useState(true);
    const [config, setConfig] = useState<any>({});
    const [filters, setFilters] = useState<any>({ severities: [], org_ids: [], rule_ids: [] });
    const [template, setTemplate] = useState('');

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [alertsRes, orgsRes] = await Promise.all([
                axios.get('/api/alerts/'),
                axios.get('/api/organizations/'),
                // axios.get('/api/rules/') // Rules not used in UI yet
            ]);
            setAlerts(alertsRes.data);
            setOrganizations(orgsRes.data);

        } catch (error) {
            console.error('Failed to fetch data', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        const payload = {
            name,
            provider,
            enabled,
            config,
            filters,
            template
        };

        try {
            if (editingAlert) {
                await axios.patch(`/api/alerts/${editingAlert.id}`, payload);
            } else {
                await axios.post('/api/alerts/', payload);
            }
            setShowModal(false);
            setEditingAlert(null);
            resetForm();
            fetchData();
            success(t('alertSaved'));
        } catch (error) {
            console.error('Failed to save alert', error);
            toastError(t('failedToSaveAlert'));
        }
    };

    const handleDeleteClick = (id: number) => {
        setDeleteId(id);
        setIsConfirmOpen(true);
    };

    const confirmDelete = async () => {
        if (!deleteId) return;
        try {
            await axios.delete(`/api/alerts/${deleteId}`);
            fetchData();
            success(t('alertDeleted'));
        } catch (error) {
            console.error('Failed to delete alert', error);
            toastError(t('failedToDeleteAlert'));
        }
    };

    const handleTest = async () => {
        const payload = {
            name,
            provider,
            enabled,
            config,
            filters,
            template
        };
        try {
            await axios.post('/api/alerts/test', payload);
            success(t('alertTestSentSuccessfully'));
        } catch (error) {
            console.error('Test failed', error);
            toastError(t('failedToTestAlert') + ': ' + error);
        }
    };

    const resetForm = () => {
        setName('');
        setProvider('webhook');
        setEnabled(true);
        setConfig({});
        setFilters({ severities: [], org_ids: [], rule_ids: [] });
        setTemplate('');
    };

    const openEdit = (alert: AlertConfig) => {
        setEditingAlert(alert);
        setName(alert.name);
        setProvider(alert.provider);
        setEnabled(alert.enabled);
        setConfig(alert.config);
        setFilters(alert.filters || { severities: [], org_ids: [], rule_ids: [] });
        setTemplate(alert.template || '');
        setShowModal(true);
    };

    const renderConfigFields = () => {
        const inputClass = "w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all";
        const labelClass = "block text-sm font-medium text-gray-700 mb-1.5";

        switch (provider) {
            case 'webhook':
            case 'feishu':
            case 'wecom':
                return (
                    <div className="space-y-4 mb-4">
                        <div>
                            <label className={labelClass}>{t('webhookURL')}</label>
                            <input
                                type="text"
                                value={config.url || ''}
                                onChange={e => setConfig({ ...config, url: e.target.value })}
                                className={inputClass}
                                placeholder={t('webhookURLPlaceholder')}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>{t('contentType') || 'Content Type'}</label>
                            <select
                                value={config.content_type || 'json'}
                                onChange={e => setConfig({ ...config, content_type: e.target.value })}
                                className={inputClass}
                            >
                                <option value="json">JSON</option>
                                <option value="text">Text</option>
                            </select>
                        </div>

                        {/* Headers Section */}
                        <div>
                            <label className={labelClass}>{t('headers') || 'Headers'}</label>
                            <div className="space-y-2 mb-2">
                                {Object.entries(config.headers || {}).map(([key, value], index) => (
                                    <div key={index} className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="Key"
                                            value={key}
                                            onChange={(e) => {
                                                const newHeaders = { ...config.headers };
                                                const val = newHeaders[key];
                                                delete newHeaders[key];
                                                newHeaders[e.target.value] = val;
                                                setConfig({ ...config, headers: newHeaders });
                                            }}
                                            className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Value"
                                            value={value as string}
                                            onChange={(e) => {
                                                const newHeaders = { ...config.headers };
                                                newHeaders[key] = e.target.value;
                                                setConfig({ ...config, headers: newHeaders });
                                            }}
                                            className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
                                        />
                                        <button
                                            onClick={() => {
                                                const newHeaders = { ...config.headers };
                                                delete newHeaders[key];
                                                setConfig({ ...config, headers: newHeaders });
                                            }}
                                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <button
                                onClick={() => {
                                    const newHeaders = { ...(config.headers || {}) };
                                    newHeaders['new-header'] = '';
                                    setConfig({ ...config, headers: newHeaders });
                                }}
                                className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center"
                            >
                                <Plus className="w-3 h-3 mr-1" /> {t('addHeader') || 'Add Header'}
                            </button>
                        </div>
                    </div>
                );
            case 'dingtalk':
                return (
                    <div className="space-y-4">
                        <div>
                            <label className={labelClass}>{t('webhookURL')}</label>
                            <input
                                type="text"
                                value={config.url || ''}
                                onChange={e => setConfig({ ...config, url: e.target.value })}
                                className={inputClass}
                                placeholder={t('dingtalkPlaceholder')}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>{t('secretOptional')}</label>
                            <input
                                type="text"
                                value={config.secret || ''}
                                onChange={e => setConfig({ ...config, secret: e.target.value })}
                                className={inputClass}
                                placeholder={t('secretPlaceholder')}
                            />
                        </div>
                    </div>
                );
            case 'email':
                return (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className={labelClass}>{t('smtpHost')}</label>
                                <input
                                    type="text"
                                    value={config.smtp_host || ''}
                                    onChange={e => setConfig({ ...config, smtp_host: e.target.value })}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className={labelClass}>{t('smtpPort')}</label>
                                <input
                                    type="number"
                                    value={config.smtp_port || 587}
                                    onChange={e => setConfig({ ...config, smtp_port: parseInt(e.target.value) })}
                                    className={inputClass}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className={labelClass}>{t('username')}</label>
                                <input
                                    type="text"
                                    value={config.smtp_user || ''}
                                    onChange={e => setConfig({ ...config, smtp_user: e.target.value })}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className={labelClass}>{t('password')}</label>
                                <input
                                    type="password"
                                    value={config.smtp_pass || ''}
                                    onChange={e => setConfig({ ...config, smtp_pass: e.target.value })}
                                    className={inputClass}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className={labelClass}>{t('fromAddress')}</label>
                                <input
                                    type="text"
                                    value={config.from_addr || ''}
                                    onChange={e => setConfig({ ...config, from_addr: e.target.value })}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className={labelClass}>{t('toAddress')}</label>
                                <input
                                    type="text"
                                    value={config.to_addr || ''}
                                    onChange={e => setConfig({ ...config, to_addr: e.target.value })}
                                    className={inputClass}
                                    placeholder={t('emailPlaceholder')}
                                />
                            </div>
                        </div>
                    </div>
                );
            default:
                return null;
        }
    };

    if (loading) return <div className="p-6">{t('loading')}</div>;

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold flex items-center">
                    <Bell className="mr-3" /> {t('alertConfiguration')}
                </h1>
                <button
                    onClick={() => { setEditingAlert(null); resetForm(); setShowModal(true); }}
                    className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-indigo-700 transition-colors"
                >
                    <Plus className="w-4 h-4 mr-2" /> {t('createAlert')}
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {alerts.map(alert => (
                    <div key={alert.id} className="bg-white rounded-lg shadow border border-gray-200 p-6">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-lg font-semibold">{alert.name}</h3>
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${alert.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                                    {alert.enabled ? t('enabled') : t('disabled')}
                                </span>
                            </div>
                            <div className="flex space-x-2">
                                <button onClick={() => openEdit(alert)} className="text-gray-400 hover:text-indigo-600">
                                    <Edit2 className="w-4 h-4" />
                                </button>
                                <button onClick={() => handleDeleteClick(alert.id)} className="text-gray-400 hover:text-red-600">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="text-sm text-gray-600 mb-4">
                            <p><strong>{t('providerLabel')}:</strong> {t(alert.provider) || alert.provider}</p>
                            {alert.filters?.severities?.length > 0 && (
                                <p><strong>{t('severitiesLabel')}:</strong> {alert.filters.severities.map((s: string) => t(s)).join(', ')}</p>
                            )}
                            {alert.filters?.org_ids?.length > 0 && (
                                <p><strong>{t('targetOrganizations')}:</strong> {alert.filters.org_ids.length} {t('orgsSelected')}</p>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* Modal */}
            <Modal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title={editingAlert ? t('editAlert') : t('newAlert')}
            >
                <div className="space-y-6">
                    {/* Basic Info */}
                    <div className="grid grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('alertName')}</label>
                            <input
                                type="text"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                                placeholder={t('exampleCriticalLeaks')}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('provider')}</label>
                            <select
                                value={provider}
                                onChange={e => setProvider(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all bg-white"
                            >
                                <option value="webhook">{t('webhook')}</option>
                                <option value="email">{t('email')}</option>
                                <option value="dingtalk">{t('dingtalk')}</option>
                                <option value="feishu">{t('feishu')}</option>
                                <option value="wecom">{t('wecom')}</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center p-4 bg-gray-50 rounded-lg border border-gray-100">
                        <div className="flex items-center h-5">
                            <input
                                type="checkbox"
                                checked={enabled}
                                onChange={e => setEnabled(e.target.checked)}
                                className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                            />
                        </div>
                        <div className="ml-3">
                            <label className="text-sm font-medium text-gray-900">{t('enableThisAlert')}</label>
                            <p className="text-xs text-gray-500">{t('enableAlertDesc')}</p>
                        </div>
                    </div>

                    <div className="border-t border-gray-100 pt-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                            <span className="w-1 h-6 bg-indigo-500 rounded-full mr-3"></span>
                            {t('template')}
                        </h3>
                        {renderConfigFields()}
                    </div>

                    <div className="border-t border-gray-100 pt-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                            <span className="w-1 h-6 bg-indigo-500 rounded-full mr-3"></span>
                            {t('filters')}
                        </h3>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">{t('severitiesLabel')}</label>
                                <div className="flex flex-wrap gap-2">
                                    {['critical', 'high', 'medium', 'low'].map(sev => (
                                        <button
                                            key={sev}
                                            onClick={() => {
                                                const current = filters.severities || [];
                                                const next = current.includes(sev)
                                                    ? current.filter((s: string) => s !== sev)
                                                    : [...current, sev];
                                                setFilters({ ...filters, severities: next });
                                            }}
                                            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${(filters.severities || []).includes(sev)
                                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                                                }`}
                                        >
                                            {sev.charAt(0).toUpperCase() + sev.slice(1)}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">{t('targetOrganizations')}</label>
                                <div className="border border-gray-200 rounded-lg overflow-hidden">
                                    <select
                                        multiple
                                        value={(filters.org_ids || []).map(String)}
                                        onChange={e => {
                                            const selected = Array.from(e.target.selectedOptions, option => parseInt(option.value));
                                            setFilters({ ...filters, org_ids: selected });
                                        }}
                                        className="w-full p-2 h-32 focus:outline-none text-sm"
                                    >
                                        {organizations.map(org => (
                                            <option key={org.id} value={org.id} className="p-2 hover:bg-indigo-5 cursor-pointer rounded">
                                                {org.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <p className="text-xs text-gray-500 mt-1.5 flex items-center">
                                    <span className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600 font-mono mr-1">Ctrl</span>
                                    {t('multiSelectHint')}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="border-t border-gray-100 pt-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                            <span className="w-1 h-6 bg-indigo-500 rounded-full mr-3"></span>
                            {t('template')}
                        </h3>
                        <textarea
                            value={template}
                            onChange={e => setTemplate(e.target.value)}
                            rows={5}
                            className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none font-mono text-sm transition-all"
                            placeholder={t('jinjaTemplatePlaceholder')}
                        />
                    </div>

                    {/* Footer */}
                    <div className="flex justify-between items-center pt-6 border-t border-gray-100">
                        <button
                            onClick={handleTest}
                            className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 hover:border-gray-300 font-medium transition-all flex items-center shadow-sm"
                        >
                            <Play className="w-4 h-4 mr-2 text-indigo-600" /> {t('testAlert')}
                        </button>
                        <div className="flex space-x-3">
                            <button
                                onClick={() => setShowModal(false)}
                                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg font-medium transition-colors"
                            >
                                {t('cancel')}
                            </button>
                            <button
                                onClick={handleSave}
                                className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium shadow-sm shadow-indigo-200 transition-all transform active:scale-95"
                            >
                                {t('saveConfiguration')}
                            </button>
                        </div>
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={confirmDelete}
                title={t('deleteAlertTitle')}
                message={t('areYouSureYouWantToDeleteThisAlert')}
                confirmText={t('delete')}
                type="danger"
            />
        </div>
    );
}
