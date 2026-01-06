import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit2, Trash2, Building, ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../components/ui/Toast';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';

interface Organization {
    id: number;
    name: string;
    pattern: string;
    description?: string;
}

const Organizations: React.FC = () => {
    const { t } = useI18n();
    const { success, error: toastError } = useToast();
    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [currentOrg, setCurrentOrg] = useState<Partial<Organization>>({});
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // Pagination State
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);

    // Confirm Dialog State
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    useEffect(() => {
        fetchOrganizations();
    }, []);

    const fetchOrganizations = async () => {
        try {
            const response = await axios.get('/api/organizations/');
            setOrganizations(response.data);
        } catch (error) {
            console.error('Failed to fetch organizations:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const url = isEditing
                ? `/api/organizations/${currentOrg.id}`
                : '/api/organizations/';

            const method = isEditing ? 'patch' : 'post';

            await axios[method](url, currentOrg);

            fetchOrganizations();
            closeModal();
            success(t('organizationSaved'));
        } catch (error) {
            console.error('Failed to save organization:', error);
            toastError(t('failedToSaveOrganization'));
        }
    };

    const handleDeleteClick = (id: number) => {
        setDeleteId(id);
        setIsConfirmOpen(true);
    };

    const confirmDelete = async () => {
        if (!deleteId) return;
        try {
            await axios.delete(`/api/organizations/${deleteId}`);
            fetchOrganizations();
            success(t('organizationDeleted'));
        } catch (error) {
            console.error('Failed to delete:', error);
            toastError(t('failedToDeleteOrganization'));
        }
    };

    const openModal = (org?: Organization) => {
        if (org) {
            setCurrentOrg(org);
            setIsEditing(true);
        } else {
            setCurrentOrg({});
            setIsEditing(false);
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setCurrentOrg({});
        setIsEditing(false);
    };

    if (isLoading) {
        return <div className="p-8 text-center text-gray-500">{t('loading')}</div>;
    }

    // Client-side Pagination
    const totalItems = organizations.length;
    const totalPages = Math.ceil(totalItems / limit);
    const paginatedOrganizations = organizations.slice((page - 1) * limit, page * limit);

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <Building className="w-8 h-8 text-indigo-600" />
                        {t('organizationsTitle')}
                    </h1>
                    <p className="text-gray-500 mt-1">{t('manageOrganizationDefinitionsForMonitoring')}</p>
                </div>
                <button
                    onClick={() => openModal()}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    {t('addOrganization')}
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('name')}</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('pattern')}</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('description')}</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">{t('actions')}</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {organizations.length === 0 ? (
                            <tr>
                                <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                                    {t('noOrganizationsFound')}
                                </td>
                            </tr>
                        ) : (
                            paginatedOrganizations.map((org) => (
                                <tr key={org.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm font-medium text-gray-900">{org.name}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <code className="text-xs font-mono bg-gray-100 px-2 py-1 rounded text-gray-800 break-all">
                                            {org.pattern}
                                        </code>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500">
                                        {org.description || '-'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <button
                                            onClick={() => openModal(org)}
                                            className="text-indigo-600 hover:text-indigo-900 mr-4"
                                            title={t('edit')}
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteClick(org.id)}
                                            className="text-red-600 hover:text-red-900"
                                            title={t('delete')}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Controls */}
            <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 flex items-center justify-between rounded-b-xl">
                <div className="flex items-center space-x-4">
                    <span className="text-sm text-gray-500">
                        Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, totalItems)} of {totalItems} entries
                    </span>
                    <select
                        value={limit}
                        onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                        className="text-sm border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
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
                        className="p-2 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        <ChevronLeft className="w-5 h-5 text-gray-600" />
                    </button>
                    <button
                        onClick={() => setPage(p => p + 1)}
                        disabled={page >= totalPages}
                        className="p-2 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        <ChevronRight className="w-5 h-5 text-gray-600" />
                    </button>
                </div>
            </div>

            {/* Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={closeModal}
                title={isEditing ? t('editOrganizationModal') : t('addOrganizationModal')}
                maxWidth="max-w-md"
            >
                <form onSubmit={handleSave} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">{t('name')}</label>
                        <input
                            type="text"
                            required
                            value={currentOrg.name || ''}
                            onChange={(e) => setCurrentOrg({ ...currentOrg, name: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                            placeholder={t('namePlaceholder')}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">{t('pattern')}</label>
                        <input
                            type="text"
                            required
                            value={currentOrg.pattern || ''}
                            onChange={(e) => setCurrentOrg({ ...currentOrg, pattern: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none font-mono text-sm transition-all"
                            placeholder={t('patternPlaceholder')}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                            {t('caseInsensitiveRegexToMatchAgainstContent')}
                        </p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">{t('description')}</label>
                        <textarea
                            value={currentOrg.description || ''}
                            onChange={(e) => setCurrentOrg({ ...currentOrg, description: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                            rows={3}
                            placeholder={t('optionalDescription')}
                        />
                    </div>

                    <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={closeModal}
                            className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors"
                        >
                            {t('cancel')}
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg font-medium transition-colors"
                        >
                            {t('save')}
                        </button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={confirmDelete}
                title={t('deleteOrganizationTitle')}
                message={t('areYouSureYouWantToDeleteThisOrganization')}
                confirmText={t('delete')}
                type="danger"
            />
        </div>
    );
};

export default Organizations;
