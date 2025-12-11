import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Activity, Shield, AlertTriangle, Play, Square, Gitlab, Github, Send, Package, Layers, FileText, Search } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';

interface Status {
    message: string;
    monitor_status: string;
    github_monitor: string;
    gitlab_monitor: string;
    telegram_monitor: string;
    pypi_monitor: string;
    npm_monitor: string;
    pastebin_monitor: string;
}

interface RuleStat {
    rule_id: string;
    count: number;
}

interface SourceStat {
    source: string;
    count: number;
}

interface ScanHistory {
    id: number;
    package_name: string;
    version: string;
    source: string;
    status: string;
    timestamp: number;
}

const Dashboard: React.FC = () => {
    const { t } = useI18n();
    const { success, error: toastError } = useToast();
    const [status, setStatus] = useState<Status | null>(null);
    const [ruleStats, setRuleStats] = useState<RuleStat[]>([]);
    const [sourceStats, setSourceStats] = useState<SourceStat[]>([]);
    const [recentScans, setRecentScans] = useState<ScanHistory[]>([]);
    const [scanSearchTerm, setScanSearchTerm] = useState('');
    const [loading, setLoading] = useState<boolean>(true);

    const fetchData = async () => {
        try {
            const [statusRes, ruleStatsRes, sourceStatsRes, historyRes] = await Promise.all([
                axios.get('/api/'),
                axios.get('/api/findings/stats'),
                axios.get('/api/findings/stats/sources'),
                axios.get(`/api/history/recent?limit=20${scanSearchTerm ? `&q=${scanSearchTerm}` : ''}`)
            ]);

            setStatus(statusRes.data);
            setRuleStats(ruleStatsRes.data);
            setSourceStats(sourceStatsRes.data);
            setRecentScans(historyRes.data);
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            fetchData();
        }, 500);
        return () => clearTimeout(delayDebounceFn);
    }, [scanSearchTerm]);

    const toggleMonitor = async (monitor: string, currentStatus: string) => {
        const action = currentStatus === 'running' ? 'stop' : 'start';
        try {
            await axios.post(`/api/control/${monitor}/${action}`);
            fetchData(); // Refresh immediately
            success(`Monitor ${monitor} ${action}ed successfully`);
        } catch (error) {
            console.error(`Failed to ${action} ${monitor} monitor`, error);
            toastError(`Failed to ${action} ${monitor} monitor`);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">{t('loadingDashboard')}</div>;

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-8">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">{t('dashboardTitle')}</h1>
                    <p className="text-gray-500 mt-1">{t('realTimeLeakMonitoringOverview')}</p>
                </div>
                <div className="flex items-center space-x-2 bg-white px-4 py-2 rounded-full shadow-sm border border-gray-200">
                    <div className={`w-3 h-3 rounded-full ${status ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                    <span className="text-sm font-medium text-gray-700">{status ? t('systemOnline') : t('systemOffline')}</span>
                </div>
            </div>

            {/* Monitor Status Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {[
                    {
                        id: 'github',
                        name: 'GitHub',
                        icon: <Github className="w-5 h-5 text-white" />,
                        status: status?.github_monitor,
                        color: 'bg-slate-900',
                        lightColor: 'bg-slate-100'
                    },
                    {
                        id: 'gitlab',
                        name: 'GitLab',
                        icon: <Gitlab className="w-5 h-5 text-white" />,
                        status: status?.gitlab_monitor,
                        color: 'bg-orange-600',
                        lightColor: 'bg-orange-50'
                    },
                    {
                        id: 'telegram',
                        name: 'Telegram',
                        icon: <Send className="w-5 h-5 text-white" />,
                        status: status?.telegram_monitor,
                        color: 'bg-blue-500',
                        lightColor: 'bg-blue-50'
                    },
                    {
                        id: 'pypi',
                        name: 'PyPI',
                        icon: <Package className="w-5 h-5 text-white" />,
                        status: status?.pypi_monitor,
                        color: 'bg-blue-600',
                        lightColor: 'bg-blue-50'
                    },
                    {
                        id: 'npm',
                        name: 'npm',
                        icon: <Layers className="w-5 h-5 text-white" />,
                        status: status?.npm_monitor,
                        color: 'bg-red-600',
                        lightColor: 'bg-red-50'
                    },
                    {
                        id: 'pastebin',
                        name: 'Pastebin',
                        icon: <FileText className="w-5 h-5 text-white" />,
                        status: status?.pastebin_monitor,
                        color: 'bg-emerald-600',
                        lightColor: 'bg-emerald-50'
                    },
                ].map(monitor => (
                    <div key={monitor.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col justify-between h-32 transition-all hover:shadow-md group">
                        <div className="flex justify-between items-start">
                            <div className={`p-2.5 rounded-lg shadow-sm ${monitor.color} transition-transform group-hover:scale-110`}>
                                {monitor.icon}
                            </div>
                            <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${monitor.status === 'running' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-gray-50 text-gray-500 border border-gray-100'
                                }`}>
                                <div className={`w-1.5 h-1.5 rounded-full ${monitor.status === 'running' ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                                {monitor.status === 'running' ? t('on') : t('off')}
                            </div>
                        </div>
                        <div className="flex justify-between items-end">
                            <div>
                                <span className="block text-xs text-gray-400 font-medium uppercase tracking-wider mb-0.5">{t('monitorLabel')}</span>
                                <span className="font-bold text-gray-900 text-lg">{t(monitor.id)}</span>
                            </div>
                            <button
                                onClick={() => toggleMonitor(monitor.id, monitor.status || 'stopped')}
                                className={`p-2 rounded-lg transition-all duration-200 ${monitor.status === 'running'
                                    ? 'text-red-500 hover:bg-red-50 hover:text-red-600'
                                    : 'text-green-500 hover:bg-green-50 hover:text-green-600'
                                    }`}
                                title={monitor.status === 'running' ? t('stopMonitor') : t('startMonitor')}
                            >
                                {monitor.status === 'running' ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Source Stats */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 lg:col-span-2">
                    <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center">
                        <Shield className="w-5 h-5 mr-2 text-indigo-600" />
                        {t('leaksBySource')}
                    </h2>
                    <div className="space-y-4">
                        {sourceStats.length === 0 ? (
                            <div className="text-center text-gray-500 py-8">{t('noSourceData')}</div>
                        ) : (
                            sourceStats.map((stat, index) => (
                                <div key={index} className="relative">
                                    <div className="flex justify-between text-sm mb-1">
                                        <span className="font-medium text-gray-700 capitalize">{stat.source}</span>
                                        <span className="text-gray-500">{stat.count} {t('findingsLabel')}</span>
                                    </div>
                                    <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                                        <div
                                            className={`h-2.5 rounded-full transition-all duration-500 ${stat.source === 'github' ? 'bg-slate-800' :
                                                stat.source === 'gitlab' ? 'bg-orange-600' :
                                                    stat.source === 'telegram' ? 'bg-blue-500' :
                                                        stat.source === 'pypi' ? 'bg-blue-600' :
                                                            stat.source === 'npm' ? 'bg-red-600' :
                                                                stat.source === 'pastebin' ? 'bg-emerald-600' :
                                                                    'bg-gray-500'
                                                }`}
                                            style={{ width: `${Math.min((stat.count / (sourceStats[0]?.count || 1)) * 100, 100)}%` }}
                                        ></div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Rule Stats */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                    <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center">
                        <AlertTriangle className="w-5 h-5 mr-2 text-orange-500" />
                        {t('topRulesTriggered')}
                    </h2>
                    <div className="space-y-3">
                        {ruleStats.slice(0, 6).map((stat, index) => (
                            <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                                <span className="text-sm font-medium text-gray-700 truncate max-w-[150px]" title={stat.rule_id}>
                                    {stat.rule_id}
                                </span>
                                <span className="bg-white px-2 py-1 rounded text-xs font-bold text-gray-600 border border-gray-200 shadow-sm">
                                    {stat.count}
                                </span>
                            </div>
                        ))}
                        {ruleStats.length === 0 && (
                            <div className="text-center text-gray-500 py-8">{t('noRuleStats')}</div>
                        )}
                    </div>
                </div>
            </div>

            {/* Recent Scans Ticker */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden relative">
                <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-white to-transparent z-10 pointer-events-none"></div>
                <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-white to-transparent z-10 pointer-events-none"></div>

                <div className="flex items-center p-4 gap-4">
                    <div className="flex items-center text-indigo-600 z-20 bg-white pr-4 border-r border-gray-100">
                        <Activity className="w-5 h-5 mr-2 animate-pulse" />
                        <span className="font-bold whitespace-nowrap">{t('liveScans')}</span>
                    </div>

                    {/* Integrated Search */}
                    <div className="relative z-20">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                        <input
                            type="text"
                            placeholder={t('filterPlaceholder')}
                            value={scanSearchTerm}
                            onChange={(e) => setScanSearchTerm(e.target.value)}
                            className="pl-8 pr-3 py-1.5 rounded-full border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 w-32 transition-all focus:w-48"
                        />
                    </div>

                    <div className="flex-1 overflow-hidden relative h-8 flex items-center">
                        <div className="animate-ticker flex items-center space-x-8 absolute whitespace-nowrap">
                            {/* Duplicate list for seamless loop */}
                            {[...recentScans, ...recentScans].map((scan, index) => (
                                <div key={`${scan.id}-${index}`} className="flex items-center space-x-2 text-sm group cursor-default">
                                    <span className="text-gray-400 text-xs">{new Date(scan.timestamp * 1000).toLocaleTimeString()}</span>
                                    <span className="font-medium text-gray-900 group-hover:text-indigo-600 transition-colors">{scan.package_name}</span>
                                    <span className="text-gray-500 text-xs">v{scan.version}</span>
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider font-bold border ${scan.source === 'npm' ? 'bg-red-50 text-red-700 border-red-100' :
                                        scan.source === 'pypi' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                                            'bg-gray-50 text-gray-700 border-gray-100'
                                        }`}>
                                        {scan.source}
                                    </span>
                                </div>
                            ))}
                            {recentScans.length === 0 && (
                                <span className="text-gray-400 italic text-sm">{t('waitingForScanActivity')}</span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes ticker {
                    0% { transform: translateX(0); }
                    100% { transform: translateX(-50%); }
                }
                .animate-ticker {
                    animation: ticker 60s linear infinite;
                }
                .animate-ticker:hover {
                    animation-play-state: paused;
                }
            `}</style>
        </div>
    );
};

export default Dashboard;
