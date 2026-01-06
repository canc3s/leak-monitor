import { useState, useEffect } from 'react';
import axios from 'axios';
import { useI18n } from '../i18n/I18nContext';
import { Layout, CheckCircle, ShieldCheck } from 'lucide-react';
import CredentialVerificationModal from '../components/CredentialVerificationModal';

const Validators = () => {
    const { t } = useI18n();
    const [validators, setValidators] = useState<any[]>([]);
    const [isVerifyOpen, setIsVerifyOpen] = useState(false);
    const [selectedValidatorId, setSelectedValidatorId] = useState('');

    useEffect(() => {
        axios.get('/api/validators/list').then(res => setValidators(res.data));
    }, []);

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                    <Layout className="w-8 h-8 text-indigo-600" />
                    {t('validators') || 'Validators'}
                </h1>
                <p className="text-gray-500 mt-1">{t('validatorsDesc') || 'Available credential validators'}</p>
                <div className="mt-4">
                    <button
                        onClick={() => { setSelectedValidatorId(''); setIsVerifyOpen(true); }}
                        className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
                    >
                        <ShieldCheck className="w-4 h-4 mr-2" />
                        {t('manualVerify') || 'Manual Verify'}
                    </button>
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {validators.map((v: any) => (
                    <div key={v.id} className="p-6 bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer" onClick={() => { setSelectedValidatorId(v.id); setIsVerifyOpen(true); }}>
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="font-bold text-lg text-gray-900">{v.name}</h3>
                            <CheckCircle className="w-5 h-5 text-green-500" />
                        </div>
                        <p className="text-gray-500 text-sm mb-4">{v.description}</p>
                        <div className="mt-auto">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                Active
                            </span>
                            <span className="ml-2 text-xs font-mono text-gray-400">{v.id}</span>
                        </div>
                    </div>
                ))}
            </div>

            <CredentialVerificationModal
                isOpen={isVerifyOpen}
                onClose={() => setIsVerifyOpen(false)}
                initialValidatorId={selectedValidatorId}
            />
        </div>
    )
}
export default Validators;
