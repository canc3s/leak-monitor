import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus, Trash2, Send, Save, CheckCircle, Gitlab, Github } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface GitHubConfig {
    id: number;
    token: string;
    description: string;
    is_active: boolean;
    rate_limit_remaining: number;
    created_at: string;
}

interface TelegramConfig {
    id: number;
    api_id: string;
    api_hash: string;
    session_name: string;
    phone_number: string;
    is_active: boolean;
}

const Settings: React.FC = () => {
    const { t } = useI18n();
    const [ghTokens, setGhTokens] = useState<GitHubConfig[]>([]);
    const [tgConfig, setTgConfig] = useState<TelegramConfig | null>(null);
    const [loading, setLoading] = useState(true);

    // Form States
    const [newToken, setNewToken] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [tgApiId, setTgApiId] = useState('');
    const [tgApiHash, setTgApiHash] = useState('');
    const [tgPhone, setTgPhone] = useState('');

    // GitLab State
    const [glSettings, setGlSettings] = useState({ url: 'https://gitlab.com' });
    const [glTokens, setGlTokens] = useState<any[]>([]);
    const [newGlToken, setNewGlToken] = useState('');
    const [newGlDesc, setNewGlDesc] = useState('');

    const fetchData = async () => {
        try {
            const [ghRes, tgRes, glSettingsRes, glTokensRes] = await Promise.allSettled([
                axios.get('/api/config/github'),
                axios.get('/api/config/telegram'),
                axios.get('/api/config/gitlab/settings'),
                axios.get('/api/config/gitlab/tokens')
            ]);

            if (ghRes.status === 'fulfilled') setGhTokens(ghRes.value.data);
            if (tgRes.status === 'fulfilled') {
                setTgConfig(tgRes.value.data);
                setTgApiId(tgRes.value.data.api_id);
                setTgApiHash(tgRes.value.data.api_hash);
                setTgPhone(tgRes.value.data.phone_number || '');
            }
            if (glSettingsRes.status === 'fulfilled') {
                setGlSettings(glSettingsRes.value.data);
            }
            if (glTokensRes.status === 'fulfilled') {
                setGlTokens(glTokensRes.value.data);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const addGitHubToken = async () => {
        if (!newToken) return;
        try {
            await axios.post('/api/config/github', {
                token: newToken,
                description: newDesc,
                is_active: true
            });
            setNewToken('');
            setNewDesc('');
            fetchData();
        } catch (error) {
            alert(t('failedToAddToken'));
        }
    };

    const deleteGitHubToken = async (id: number) => {
        if (!confirm(t('areYouSure'))) return;
        try {
            await axios.delete(`/api/config/github/${id}`);
            fetchData();
        } catch (error) {
            alert(t('failedToDeleteToken'));
        }
    };

    const saveTelegramConfig = async () => {
        try {
            await axios.post('/api/config/telegram', {
                api_id: tgApiId,
                api_hash: tgApiHash,
                phone_number: tgPhone,
                is_active: true
            });
            alert(t('telegramConfigSaved'));
            fetchData();
        } catch (error) {
            alert(t('failedToSaveTelegramConfig'));
        }
    };

    const saveGitLabSettings = async () => {
        try {
            await axios.post('/api/config/gitlab/settings', {
                url: glSettings.url,
                is_active: true
            });
            alert(t('gitlabSettingsSaved'));
        } catch (error) {
            alert(t('failedToSaveGitlabSettings'));
        }
    };

    const addGitLabToken = async () => {
        if (!newGlToken) return;
        try {
            await axios.post('/api/config/gitlab/tokens', {
                token: newGlToken,
                description: newGlDesc,
                is_active: true
            });
            setNewGlToken('');
            setNewGlDesc('');
            fetchData();
        } catch (error) {
            alert(t('failedToAddGitlabToken'));
        }
    };

    const deleteGitLabToken = async (id: number) => {
        if (!confirm(t('areYouSure'))) return;
        try {
            await axios.delete(`/api/config/gitlab/tokens/${id}`);
            fetchData();
        } catch (error) {
            alert(t('failedToDeleteGitlabToken'));
        }
    };

    if (loading) return <div className="text-slate-500">{t('loadingSettings')}</div>;

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold text-slate-900">{t('settingsTitle')}</h1>
                <p className="text-slate-500 mt-1">{t('manageApiKeysAndSystemConfigurations')}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* GitHub Configuration */}
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-full">
                        <div className="flex items-center space-x-3 mb-6">
                            <div className="p-2 bg-slate-900 rounded-lg">
                                <Github className="w-5 h-5 text-white" />
                            </div>
                            <h2 className="text-lg font-semibold text-slate-900">{t('gitHubTokens')}</h2>
                        </div>

                        <div className="space-y-4 mb-6">
                            {ghTokens.map(token => (
                                <div key={token.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <div className="overflow-hidden">
                                        <div className="font-mono text-sm text-slate-700 truncate w-48">
                                            {token.token.substring(0, 8)}...{token.token.substring(token.token.length - 4)}
                                        </div>
                                        <div className="text-xs text-slate-500">{token.description || t('noDescription')}</div>
                                    </div>
                                    <div className="flex items-center space-x-4">
                                        <div className="text-right">
                                            <div className="text-xs text-slate-400">{t('rateLimit')}</div>
                                            <div className={`text-sm font-medium ${token.rate_limit_remaining < 100 ? 'text-red-500' : 'text-green-600'}`}>
                                                {token.rate_limit_remaining}
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => deleteGitHubToken(token.id)}
                                            className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {ghTokens.length === 0 && (
                                <div className="text-center py-4 text-slate-400 text-sm">{t('noTokensAddedYet')}</div>
                            )}
                        </div>

                        <div className="space-y-3 pt-4 border-t border-slate-100">
                            <h3 className="text-sm font-medium text-slate-700">Add New Token</h3>
                            <input
                                type="text"
                                placeholder="ghp_..."
                                value={newToken}
                                onChange={e => setNewToken(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500/20 focus:border-slate-500 transition-all"
                            />
                            <input
                                type="text"
                                placeholder={t('descriptionExample')}
                                value={newDesc}
                                onChange={e => setNewDesc(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500/20 focus:border-slate-500 transition-all"
                            />
                            <button
                                onClick={addGitHubToken}
                                disabled={!newToken}
                                className="w-full flex items-center justify-center space-x-2 bg-slate-900 text-white py-2 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <Plus className="w-4 h-4" />
                                <span>{t('addToken')}</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* GitLab Configuration */}
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-full">
                        <div className="flex items-center space-x-3 mb-6">
                            <div className="p-2 bg-orange-600 rounded-lg">
                                <Gitlab className="w-5 h-5 text-white" />
                            </div>
                            <h2 className="text-lg font-semibold text-slate-900">{t('gitlabConfiguration')}</h2>
                        </div>

                        <div className="space-y-4">
                            {/* Global Settings */}
                            <div className="pb-4 border-b border-slate-100">
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('gitlabInstanceURL')}</label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={glSettings.url}
                                        onChange={e => setGlSettings({ ...glSettings, url: e.target.value })}
                                        placeholder="https://gitlab.com"
                                        className="flex-1 px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                                    />
                                    <button
                                        onClick={saveGitLabSettings}
                                        className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors text-sm font-medium"
                                    >
                                        {t('saveURL')}
                                    </button>
                                </div>
                            </div>

                            {/* Tokens List */}
                            <div>
                                <h3 className="text-sm font-medium text-slate-700 mb-3">Access Tokens</h3>
                                <div className="space-y-3 mb-4">
                                    {glTokens.map(token => (
                                        <div key={token.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                                            <div className="overflow-hidden">
                                                <div className="font-mono text-sm text-slate-700 truncate w-48">
                                                    {token.token.substring(0, 8)}...{token.token.substring(token.token.length - 4)}
                                                </div>
                                                <div className="text-xs text-slate-500">{token.description || t('noDescription')}</div>
                                            </div>
                                            <button
                                                onClick={() => deleteGitLabToken(token.id)}
                                                className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                    {glTokens.length === 0 && (
                                        <div className="text-center py-4 text-slate-400 text-sm">{t('noTokensAddedYet')}</div>
                                    )}
                                </div>

                                {/* Add Token */}
                                <div className="space-y-3">
                                    <input
                                        type="text"
                                        placeholder="glpat-..."
                                        value={newGlToken}
                                        onChange={e => setNewGlToken(e.target.value)}
                                        className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Description"
                                        value={newGlDesc}
                                        onChange={e => setNewGlDesc(e.target.value)}
                                        className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                                    />
                                    <button
                                        onClick={addGitLabToken}
                                        disabled={!newGlToken}
                                        className="w-full flex items-center justify-center space-x-2 bg-orange-600 text-white py-2 rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>{t('addToken')}</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Telegram Configuration */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex items-center space-x-3 mb-6">
                            <div className="p-2 bg-blue-500 rounded-lg">
                                <Send className="w-5 h-5 text-white" />
                            </div>
                            <h2 className="text-lg font-semibold text-slate-900">{t('telegramConfiguration')}</h2>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('apiID')}</label>
                                <input
                                    type="text"
                                    value={tgApiId}
                                    onChange={e => setTgApiId(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('apiHash')}</label>
                                <input
                                    type="password"
                                    value={tgApiHash}
                                    onChange={e => setTgApiHash(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('phoneNumber')}</label>
                                <input
                                    type="text"
                                    placeholder="+1234567890"
                                    value={tgPhone}
                                    onChange={e => setTgPhone(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                />
                            </div>

                            <div className="pt-4">
                                <button
                                    onClick={saveTelegramConfig}
                                    className="w-full flex items-center justify-center space-x-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{t('saveConfiguration')}</span>
                                </button>
                            </div>

                            {tgConfig && (
                                <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-100 flex items-center space-x-2 text-sm text-green-700">
                                    <CheckCircle className="w-4 h-4" />
                                    <span>{t('configurationIsActive')}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Settings;
