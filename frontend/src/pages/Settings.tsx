import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus, Trash2, Key, Send, Save, CheckCircle } from 'lucide-react';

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
    const [ghTokens, setGhTokens] = useState<GitHubConfig[]>([]);
    const [tgConfig, setTgConfig] = useState<TelegramConfig | null>(null);
    const [loading, setLoading] = useState(true);

    // Form States
    const [newToken, setNewToken] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [tgApiId, setTgApiId] = useState('');
    const [tgApiHash, setTgApiHash] = useState('');
    const [tgPhone, setTgPhone] = useState('');

    const fetchData = async () => {
        try {
            const [ghRes, tgRes] = await Promise.allSettled([
                axios.get('http://localhost:8000/config/github'),
                axios.get('http://localhost:8000/config/telegram')
            ]);

            if (ghRes.status === 'fulfilled') setGhTokens(ghRes.value.data);
            if (tgRes.status === 'fulfilled') {
                setTgConfig(tgRes.value.data);
                setTgApiId(tgRes.value.data.api_id);
                setTgApiHash(tgRes.value.data.api_hash);
                setTgPhone(tgRes.value.data.phone_number || '');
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
            await axios.post('http://localhost:8000/config/github', {
                token: newToken,
                description: newDesc,
                is_active: true
            });
            setNewToken('');
            setNewDesc('');
            fetchData();
        } catch (error) {
            alert('Failed to add token');
        }
    };

    const deleteGitHubToken = async (id: number) => {
        if (!confirm('Are you sure?')) return;
        try {
            await axios.delete(`http://localhost:8000/config/github/${id}`);
            fetchData();
        } catch (error) {
            alert('Failed to delete token');
        }
    };

    const saveTelegramConfig = async () => {
        try {
            await axios.post('http://localhost:8000/config/telegram', {
                api_id: tgApiId,
                api_hash: tgApiHash,
                phone_number: tgPhone,
                is_active: true
            });
            alert('Telegram config saved!');
            fetchData();
        } catch (error) {
            alert('Failed to save Telegram config');
        }
    };

    if (loading) return <div className="text-slate-500">Loading settings...</div>;

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
                <p className="text-slate-500 mt-1">Manage API keys and system configurations</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* GitHub Configuration */}
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex items-center space-x-3 mb-6">
                            <div className="p-2 bg-slate-100 rounded-lg">
                                <Key className="w-5 h-5 text-slate-700" />
                            </div>
                            <h2 className="text-lg font-semibold text-slate-900">GitHub Tokens</h2>
                        </div>

                        <div className="space-y-4 mb-6">
                            {ghTokens.map(token => (
                                <div key={token.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <div className="overflow-hidden">
                                        <div className="font-mono text-sm text-slate-700 truncate w-48">
                                            {token.token.substring(0, 8)}...{token.token.substring(token.token.length - 4)}
                                        </div>
                                        <div className="text-xs text-slate-500">{token.description || 'No description'}</div>
                                    </div>
                                    <div className="flex items-center space-x-4">
                                        <div className="text-right">
                                            <div className="text-xs text-slate-400">Rate Limit</div>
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
                                <div className="text-center py-4 text-slate-400 text-sm">No tokens added yet</div>
                            )}
                        </div>

                        <div className="space-y-3 pt-4 border-t border-slate-100">
                            <h3 className="text-sm font-medium text-slate-700">Add New Token</h3>
                            <input
                                type="text"
                                placeholder="ghp_..."
                                value={newToken}
                                onChange={e => setNewToken(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                            />
                            <input
                                type="text"
                                placeholder="Description (e.g. Personal Token)"
                                value={newDesc}
                                onChange={e => setNewDesc(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                            />
                            <button
                                onClick={addGitHubToken}
                                disabled={!newToken}
                                className="w-full flex items-center justify-center space-x-2 bg-slate-900 text-white py-2 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Add Token</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Telegram Configuration */}
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex items-center space-x-3 mb-6">
                            <div className="p-2 bg-blue-50 rounded-lg">
                                <Send className="w-5 h-5 text-blue-600" />
                            </div>
                            <h2 className="text-lg font-semibold text-slate-900">Telegram Configuration</h2>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">API ID</label>
                                <input
                                    type="text"
                                    value={tgApiId}
                                    onChange={e => setTgApiId(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">API Hash</label>
                                <input
                                    type="password"
                                    value={tgApiHash}
                                    onChange={e => setTgApiHash(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number</label>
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
                                    <span>Save Configuration</span>
                                </button>
                            </div>

                            {tgConfig && (
                                <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-100 flex items-center space-x-2 text-sm text-green-700">
                                    <CheckCircle className="w-4 h-4" />
                                    <span>Configuration is active</span>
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
