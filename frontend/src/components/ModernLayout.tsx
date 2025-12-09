import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';

const ModernLayout: React.FC = () => {
    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
            <Sidebar />
            <main className="pl-64 min-h-screen transition-all duration-300">
                <div className="max-w-7xl mx-auto p-8">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default ModernLayout;
