import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Search, Filter, ChevronLeft, ChevronRight, Eye, X, Copy, Check } from 'lucide-react';

interface Status {
    message: string;
    monitor_status: string;
    github_monitor: string;
    telegram_monitor: string;
    pypi_monitor: string;
    npm_monitor: string;
    pastebin_monitor: string;
}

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
}

interface RuleStat {
    rule_id: string;
    count: number;
}

const Dashboard: React.FC = () => {
    const [status, setStatus] = useState<Status | null>(null);
    const [findings, setFindings] = useState<Finding[]>([]);
    const [loading, setLoading] = useState<boolean>(true);

    // Findings State
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [searchTerm, setSearchTerm] = useState('');
    const [severityFilter, setSeverityFilter] = useState('');
    const [sourceFilter, setSourceFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('new'); // Default to 'new' (hide FP/Test Key)
    const [ruleFilter, setRuleFilter] = useState('');
    const [ruleStats, setRuleStats] = useState<RuleStat[]>([]);
    const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null); // For Modal
    const [copied, setCopied] = useState(false);

    const [scanHistory, setScanHistory] = useState<any[]>([]);
    const [scanSearchTerm, setScanSearchTerm] = useState('');

    const fetchStatus = async () => {
        try {
            const statusRes = await axios.get('http://localhost:8000/');
            setStatus(statusRes.data);
        } catch (error) {
            console.error('Error fetching status:', error);
        }
    };

    const fetchFindings = async () => {
        try {
            // Fetch all findings (backend defaults to 5000 limit)
            const findingsRes = await axios.get('http://localhost:8000/findings?limit=5000');
            setFindings(findingsRes.data);

            // Also fetch stats
            const statsRes = await axios.get('http://localhost:8000/findings/stats');
            setRuleStats(statsRes.data);
        } catch (error) {
            console.error('Error fetching findings:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchScanHistory = async () => {
        try {
            let url = 'http://localhost:8000/history/recent?limit=10';
            if (scanSearchTerm) {
                url = `http://localhost:8000/history/search?q=${scanSearchTerm}&limit=10`;
            }
            const res = await axios.get(url);
            setScanHistory(res.data);
        } catch (error) {
            console.error('Error fetching scan history:', error);
        }
    };

    useEffect(() => {
        fetchStatus();
        fetchFindings();
        fetchScanHistory();
        const interval = setInterval(() => {
            fetchStatus();
            fetchScanHistory();
            // Optional: Auto-refresh findings? 
            // If we are doing frontend pagination, we can refresh in background.
        }, 5000);
        return () => clearInterval(interval);
    }, []); // Only fetch once on mount (and then maybe poll)

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            fetchScanHistory();
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [scanSearchTerm]);

    // Client-side Filtering & Pagination
    const filteredFindings = findings.filter(f => {
        const matchesSearch = !searchTerm ||
            f.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
            f.rule_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            f.file_path.toLowerCase().includes(searchTerm.toLowerCase()) ||
            f.match.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesSeverity = !severityFilter || f.severity === severityFilter;
        const matchesSource = !sourceFilter || f.source === sourceFilter;
        const matchesStatus = !statusFilter || (statusFilter === 'all' ? true : f.status === statusFilter) || (!f.status && statusFilter === 'new'); // Handle legacy/null as new
        const matchesRule = !ruleFilter || f.rule_id === ruleFilter;

        return matchesSearch && matchesSeverity && matchesSource && matchesStatus && matchesRule;
    });

    const totalItems = filteredFindings.length;
    const totalPages = Math.ceil(totalItems / limit);
    const paginatedFindings = filteredFindings.slice((page - 1) * limit, page * limit);

    // Reset page when filters change
    useEffect(() => {
        setPage(1);
    }, [searchTerm, severityFilter, sourceFilter, statusFilter, ruleFilter]);

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (loading) {
        return <div className="p-4">Loading...</div>;
    }

    return (
        <div className="p-6 max-w-4xl mx-auto">
            <h1 className="text-3xl font-bold mb-6">Leak Monitor Dashboard</h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
                    <h2 className="text-xl font-semibold mb-2">System Status</h2>
                    <div className="flex items-center">
                        <div className={`w-3 h-3 rounded-full mr-2 ${status ? 'bg-green-500' : 'bg-red-500'}`}></div>
                        <span>{status ? 'Online' : 'Offline'}</span>
                    </div>
                    <p className="mt-2 text-gray-600">{status?.message}</p>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
                    <h2 className="text-xl font-semibold mb-4">Monitor Control</h2>

                    {/* GitHub Monitor */}
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center">
                            <div className={`w-3 h-3 rounded-full mr-2 ${status?.github_monitor === 'running' ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                            <span className="font-medium">GitHub Monitor</span>
                        </div>
                        <button
                            onClick={async () => {
                                const action = status?.github_monitor === 'running' ? 'stop' : 'start';
                                try {
                                    await axios.post(`http://localhost:8000/control/github/${action}`);
                                    // Status will update on next poll
                                } catch (e) {
                                    console.error(e);
                                    alert(`Failed to ${action} GitHub monitor`);
                                }
                            }}
                            className={`px-3 py-1 rounded text-sm font-medium text-white ${status?.github_monitor === 'running' ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}`}
                        >
                            {status?.github_monitor === 'running' ? 'Stop' : 'Start'}
                        </button>
                    </div>

                    {/* Telegram Monitor */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center">
                            <div className={`w-3 h-3 rounded-full mr-2 ${status?.telegram_monitor === 'running' ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                            <span className="font-medium">Telegram Monitor</span>
                        </div>
                        <button
                            onClick={async () => {
                                const action = status?.telegram_monitor === 'running' ? 'stop' : 'start';
                                try {
                                    await axios.post(`http://localhost:8000/control/telegram/${action}`);
                                } catch (e) {
                                    console.error(e);
                                    alert(`Failed to ${action} Telegram monitor`);
                                }
                            }}
                            className={`px-3 py-1 rounded text-sm font-medium text-white ${status?.telegram_monitor === 'running' ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}`}
                        >
                            {status?.telegram_monitor === 'running' ? 'Stop' : 'Start'}
                        </button>
                    </div>

                    {/* PyPI Monitor */}
                    <div className="flex items-center justify-between mb-4 mt-4">
                        <div className="flex items-center">
                            <div className={`w-3 h-3 rounded-full mr-2 ${status?.pypi_monitor === 'running' ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                            <span className="font-medium">PyPI Monitor</span>
                        </div>
                        <button
                            onClick={async () => {
                                const action = status?.pypi_monitor === 'running' ? 'stop' : 'start';
                                try {
                                    await axios.post(`http://localhost:8000/control/pypi/${action}`);
                                } catch (e) {
                                    console.error(e);
                                    alert(`Failed to ${action} PyPI monitor`);
                                }
                            }}
                            className={`px-3 py-1 rounded text-sm font-medium text-white ${status?.pypi_monitor === 'running' ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}`}
                        >
                            {status?.pypi_monitor === 'running' ? 'Stop' : 'Start'}
                        </button>
                    </div>

                    {/* npm Monitor */}
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center">
                            <div className={`w-3 h-3 rounded-full mr-2 ${status?.npm_monitor === 'running' ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                            <span className="font-medium">npm Monitor</span>
                        </div>
                        <button
                            onClick={async () => {
                                const action = status?.npm_monitor === 'running' ? 'stop' : 'start';
                                try {
                                    await axios.post(`http://localhost:8000/control/npm/${action}`);
                                } catch (e) {
                                    console.error(e);
                                    alert(`Failed to ${action} npm monitor`);
                                }
                            }}
                            className={`px-3 py-1 rounded text-sm font-medium text-white ${status?.npm_monitor === 'running' ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}`}
                        >
                            {status?.npm_monitor === 'running' ? 'Stop' : 'Start'}
                        </button>
                    </div>

                    {/* Pastebin Monitor */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center">
                            <div className={`w-3 h-3 rounded-full mr-2 ${status?.pastebin_monitor === 'running' ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                            <span className="font-medium">Pastebin Monitor</span>
                        </div>
                        <button
                            onClick={async () => {
                                const action = status?.pastebin_monitor === 'running' ? 'stop' : 'start';
                                try {
                                    await axios.post(`http://localhost:8000/control/pastebin/${action}`);
                                } catch (e) {
                                    console.error(e);
                                    alert(`Failed to ${action} Pastebin monitor`);
                                }
                            }}
                            className={`px-3 py-1 rounded text-sm font-medium text-white ${status?.pastebin_monitor === 'running' ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}`}
                        >
                            {status?.pastebin_monitor === 'running' ? 'Stop' : 'Start'}
                        </button>
                    </div>
                </div>
            </div>

            <div className="mt-8">
                {/* Rule Stats / Quick Filters */}
                <div className="mb-6">
                    <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Findings by Rule</h3>
                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => { setRuleFilter(''); setPage(1); }}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${ruleFilter === ''
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                                }`}
                        >
                            All Findings
                        </button>
                        {ruleStats.map(stat => (
                            <button
                                key={stat.rule_id}
                                onClick={() => { setRuleFilter(stat.rule_id === ruleFilter ? '' : stat.rule_id); setPage(1); }}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border flex items-center gap-2 ${ruleFilter === stat.rule_id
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
                        ))}
                    </div>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-4">
                    <h2 className="text-2xl font-bold">Recent Findings</h2>

                    <div className="flex flex-wrap items-center gap-3">
                        {/* Search */}
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search..."
                                value={searchTerm}
                                onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
                                className="pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                            />
                        </div>

                        {/* Filters */}
                        <select
                            value={severityFilter}
                            onChange={e => { setSeverityFilter(e.target.value); setPage(1); }}
                            className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        >
                            <option value="">All Severities</option>
                            <option value="critical">Critical</option>
                            <option value="high">High</option>
                            <option value="medium">Medium</option>
                            <option value="low">Low</option>
                        </select>

                        <select
                            value={sourceFilter}
                            onChange={e => { setSourceFilter(e.target.value); setPage(1); }}
                            className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        >
                            <option value="">All Sources</option>
                            <option value="github">GitHub</option>
                            <option value="telegram">Telegram</option>
                            <option value="pypi">PyPI</option>
                            <option value="pypi">PyPI</option>
                            <option value="npm">npm</option>
                            <option value="pastebin">Pastebin</option>
                        </select>

                        <select
                            value={statusFilter}
                            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                            className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        >
                            <option value="new">New Only</option>
                            <option value="all">All Statuses</option>
                            <option value="false_positive">False Positives</option>
                            <option value="test_key">Test Keys</option>
                        </select>
                    </div>
                </div>

                <div className="bg-white rounded-lg shadow overflow-hidden border border-gray-200">
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Severity</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rule</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Source</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Match</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {paginatedFindings.length === 0 ? (
                                    <tr>
                                        <td className="px-6 py-8 text-center text-sm text-gray-500" colSpan={5}>
                                            No findings match your filters
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedFindings.map((finding, index) => (
                                        <tr key={index} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full 
                            ${finding.severity === 'high' || finding.severity === 'critical' ? 'bg-red-100 text-red-800' :
                                                        finding.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                                                    {finding.severity}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm font-medium text-gray-900">{finding.rule_id}</div>
                                                <div className="text-xs text-gray-500 truncate max-w-[150px]">{finding.description}</div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                <div className="flex items-center space-x-2">
                                                    <span className="capitalize text-gray-700">{finding.source || 'Unknown'}</span>
                                                    {finding.url && (
                                                        <a href={finding.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 hover:underline text-xs">
                                                            View
                                                        </a>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-500 font-mono">
                                                <div
                                                    className="cursor-pointer hover:bg-gray-100 p-1 rounded truncate max-w-[200px]"
                                                    onClick={() => setSelectedFinding(finding)}
                                                    title="Click to view full match"
                                                >
                                                    {finding.match}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <button
                                                    onClick={() => setSelectedFinding(finding)}
                                                    className="text-indigo-600 hover:text-indigo-900"
                                                >
                                                    <Eye className="w-4 h-4" />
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
                                Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, totalItems)} of {totalItems} findings
                            </span>
                            <select
                                value={limit}
                                onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                                className="text-sm border-gray-200 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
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
                                className="p-1 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => setPage(p => p + 1)}
                                disabled={page >= totalPages}
                                className="p-1 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronRight className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Finding Detail Modal */}
            {selectedFinding && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-start">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                    Finding Details
                                    <span className={`px-2 py-0.5 text-xs rounded-full ${selectedFinding.severity === 'high' || selectedFinding.severity === 'critical' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                        {selectedFinding.severity}
                                    </span>
                                </h2>
                                <p className="text-sm text-gray-500 mt-1">{selectedFinding.description}</p>
                            </div>
                            <button onClick={() => setSelectedFinding(null)} className="text-gray-400 hover:text-gray-600">
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-semibold text-gray-500 uppercase">Rule ID</label>
                                    <div className="text-sm font-mono text-gray-900 mt-1">{selectedFinding.rule_id}</div>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-gray-500 uppercase">Source</label>
                                    <div className="text-sm text-gray-900 mt-1 flex items-center gap-2">
                                        <span className="capitalize">{selectedFinding.source || 'Unknown'}</span>
                                        {selectedFinding.url && (
                                            <a href={selectedFinding.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline text-xs">
                                                (Open Link)
                                            </a>
                                        )}
                                    </div>
                                </div>
                                <div className="col-span-2">
                                    <label className="text-xs font-semibold text-gray-500 uppercase">File Path / Context</label>
                                    <div className="text-sm font-mono text-gray-700 mt-1 break-all bg-gray-50 p-2 rounded border border-gray-100">
                                        {selectedFinding.file_path || 'N/A'}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-xs font-semibold text-gray-500 uppercase">Matched Content</label>
                                    <button
                                        onClick={() => copyToClipboard(selectedFinding.match)}
                                        className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800"
                                    >
                                        {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                        {copied ? 'Copied!' : 'Copy'}
                                    </button>
                                </div>
                                <div className="bg-slate-900 rounded-lg p-4 overflow-x-auto">
                                    <pre className="text-sm font-mono text-green-400 whitespace-pre-wrap break-all">
                                        {selectedFinding.match}
                                    </pre>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-between items-center">
                            <div className="flex gap-2">
                                <button
                                    onClick={async () => {
                                        if (!selectedFinding) return;
                                        try {
                                            await axios.patch(`http://localhost:8000/findings/${selectedFinding.id}`, { status: 'false_positive' });
                                            // Update local state
                                            setFindings(findings.map(f => f.id === selectedFinding.id ? { ...f, status: 'false_positive' } : f));
                                            setSelectedFinding({ ...selectedFinding, status: 'false_positive' });
                                        } catch (e) {
                                            console.error(e);
                                            alert('Failed to update status');
                                        }
                                    }}
                                    className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-medium rounded transition-colors"
                                >
                                    Mark False Positive
                                </button>
                                <button
                                    onClick={async () => {
                                        if (!selectedFinding) return;
                                        try {
                                            await axios.patch(`http://localhost:8000/findings/${selectedFinding.id}`, { status: 'test_key' });
                                            setFindings(findings.map(f => f.id === selectedFinding.id ? { ...f, status: 'test_key' } : f));
                                            setSelectedFinding({ ...selectedFinding, status: 'test_key' });
                                        } catch (e) {
                                            console.error(e);
                                            alert('Failed to update status');
                                        }
                                    }}
                                    className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-medium rounded transition-colors"
                                >
                                    Mark Test Key
                                </button>
                            </div>
                            <button
                                onClick={() => setSelectedFinding(null)}
                                className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Scan History Section */}
            <div className="mt-8 mb-12">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-bold">Recent Scans</h2>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search package..."
                            value={scanSearchTerm}
                            onChange={(e) => setScanSearchTerm(e.target.value)}
                            className="pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 w-64"
                        />
                    </div>
                </div>

                <div className="bg-white rounded-lg shadow overflow-hidden border border-gray-200">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Package</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Version</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Source</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {scanHistory.length === 0 ? (
                                <tr>
                                    <td className="px-6 py-4 text-center text-sm text-gray-500" colSpan={5}>
                                        No scan history found
                                    </td>
                                </tr>
                            ) : (
                                scanHistory.map((scan) => (
                                    <tr key={scan.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {new Date(scan.timestamp * 1000).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                            {scan.package_name}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {scan.version}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 capitalize">
                                            {scan.source}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                                            <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${scan.status === 'scanned' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                                                }`}>
                                                {scan.status}
                                            </span>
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
