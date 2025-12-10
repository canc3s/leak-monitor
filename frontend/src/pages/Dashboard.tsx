import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { AlertTriangle, CheckCircle, Activity, Search } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import StatCard from '../components/StatCard';
import MonitorRow from '../components/MonitorControl';
import { useI18n } from '../i18n/I18nContext';

interface Status {
    message: string;
    monitor_status: string;
    github_monitor: string;
    telegram_monitor: string;
}

interface Finding {
    rule_id: string;
    description: string;
    severity: string;
    match: string;
    file_path: string;
    url: string;
    timestamp: number;
    source: string;
}

const Dashboard: React.FC = () => {
    const { t } = useI18n();
    const [status, setStatus] = useState<Status | null>(null);
    const [findings, setFindings] = useState<Finding[]>([]);
    const [loading, setLoading] = useState<boolean>(true);

    const fetchData = async () => {
        try {
            const [statusRes, findingsRes] = await Promise.all([
                axios.get('/api/'),
                axios.get('/api/findings')
            ]);
            setStatus(statusRes.data);
            setFindings(findingsRes.data);
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => clearInterval(interval);
    }, []);

    // Mock Chart Data (Replace with real aggregation later)
    const chartData = [
        { name: t('mon'), findings: 4 },
        { name: t('tue'), findings: 3 },
        { name: t('wed'), findings: 2 },
        { name: t('thu'), findings: 7 },
        { name: t('fri'), findings: 5 },
        { name: t('sat'), findings: 8 },
        { name: t('sun'), findings: findings.length },
    ];

    if (loading) return <div className="flex items-center justify-center h-full text-slate-400">{t('loadingDashboard')}</div>;

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">{t('dashboardTitle')}</h1>
                    <p className="text-slate-500 mt-1">{t('realTimeLeakMonitoringOverview')}</p>
                </div>
                <div className="flex items-center space-x-2 text-sm text-slate-600 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-sm">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <span>{t('systemOnline')}</span>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                    title={t('totalFindings')}
                    value={findings.length}
                    icon={AlertTriangle}
                    color="indigo"
                    trend={`+12% ${t('thisWeek')}`}
                />
                <StatCard
                    title={t('activeMonitors')}
                    value={status?.monitor_status === 'running' ? 2 : 0}
                    icon={Activity}
                    color="green"
                />
                <StatCard
                    title={t('rulesActive')}
                    value="222"
                    icon={CheckCircle}
                    color="blue"
                />
                <StatCard
                    title={t('scannedItems')}
                    value="1.2k"
                    icon={Search}
                    color="purple"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Chart */}
                <div className="lg:col-span-2 glass-card p-6">
                    <h3 className="text-lg font-semibold text-slate-800 mb-6">{t('leakDetectionActivity')}</h3>
                    <div className="h-80 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData}>
                                <defs>
                                    <linearGradient id="colorFindings" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                                <XAxis dataKey="name" stroke="#94a3b8" axisLine={false} tickLine={false} />
                                <YAxis stroke="#94a3b8" axisLine={false} tickLine={false} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#1e293b', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                                    itemStyle={{ color: '#6366f1' }}
                                />
                                <Area type="monotone" dataKey="findings" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorFindings)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Monitor Control */}
                <div className="glass-card p-6">
                    <h3 className="text-lg font-semibold text-slate-800 mb-6">{t('monitorStatus')}</h3>
                    <div className="space-y-4">
                        <MonitorRow
                            name={t('githubScanner')}
                            type="github"
                            status={status?.github_monitor || 'stopped'}
                            onUpdate={fetchData}
                        />
                        <MonitorRow
                            name={t('telegramListener')}
                            type="telegram"
                            status={status?.telegram_monitor || 'stopped'}
                            onUpdate={fetchData}
                        />
                    </div>
                </div>
            </div>

            {/* Recent Findings Table */}
            <div className="glass-card overflow-hidden">
                <div className="p-6 border-b border-slate-100">
                    <h3 className="text-lg font-semibold text-slate-800">{t('findings')}</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-medium">
                            <tr>
                                <th className="px-6 py-4">{t('severity')}</th>
                                <th className="px-6 py-4">{t('ruleId')}</th>
                                <th className="px-6 py-4">{t('source')}</th>
                                <th className="px-6 py-4">{t('match')}</th>
                                <th className="px-6 py-4">{t('actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {findings.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                                        {t('noFindingsFound')}
                                    </td>
                                </tr>
                            ) : (
                                findings.map((finding, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${finding.severity === 'high' || finding.severity === 'critical'
                                                ? 'bg-red-500/10 text-red-400 border-red-500/20'
                                                : finding.severity === 'medium'
                                                    ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
                                                    : 'bg-green-50 text-green-700 border-green-200'
                                                }`}>
                                                {t(finding.severity)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-slate-700 font-medium">{finding.rule_id}</td>
                                        <td className="px-6 py-4 text-slate-500">{finding.source ? t(finding.source) : t('unknown')}</td>
                                        <td className="px-6 py-4">
                                            <code className="px-2 py-1 rounded bg-slate-100 border border-slate-200 text-indigo-600 text-xs font-mono">
                                                {finding.match.substring(0, 30)}{finding.match.length > 30 ? '...' : ''}
                                            </code>
                                        </td>
                                        <td className="px-6 py-4">
                                            <a
                                                href={finding.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-sm text-indigo-600 hover:text-indigo-800 hover:underline"
                                            >
                                                {t('viewDetails')}
                                            </a>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
