import { useState, useEffect } from 'react';
import axios from 'axios';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';
import { ShieldCheck } from 'lucide-react';

interface FindingValidation {
    id: number;
    validator_id: string;
    is_valid: boolean;
    identity: string;
    account_id: string;
    scopes: string[];
    meta: any;
    validation_time: string;
}

const ValidationResults = () => {
    const { t } = useI18n();
    const { error } = useToast();
    const [results, setResults] = useState<FindingValidation[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchResults();
    }, []);

    const fetchResults = async () => {
        try {
            const res = await axios.get('/api/validators/results');
            setResults(res.data);
        } catch (e) {
            error("Failed to fetch validation results", e);
        } finally {
            setLoading(false);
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
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left bg-white">
                        <thead className="bg-gray-50 border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('accountId')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('identityLabel')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('scopes')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('validator')}</th>
                                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('time')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {results.map(r => (
                                <tr key={r.id}>
                                    <td className="px-6 py-4 text-xs font-mono text-gray-600">{r.account_id}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold text-sm text-gray-900">{r.identity}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-xs">
                                        <div className="flex flex-wrap gap-1">
                                            {r.scopes && r.scopes.map((s, i) => (
                                                <span key={i} className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded border border-blue-100">{s}</span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center px-2 py-1 rounded bg-gray-100 text-gray-700 text-xs font-mono">
                                            {r.validator_id}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-xs text-gray-500">
                                        {new Date(r.validation_time).toLocaleString()}
                                    </td>
                                </tr>
                            ))}
                            {results.length === 0 && !loading && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                                        No verified credentials found yet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
export default ValidationResults;
