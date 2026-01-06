
import { NavLink } from 'react-router-dom';
import {
    LayoutDashboard,
    ShieldAlert,
    Activity,
    Settings,
    Building,
    Bell,
    FileText,
    ShieldCheck
} from 'lucide-react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSwitcher } from '../i18n/LanguageSwitcher';

const Sidebar = () => {
    const { t } = useI18n();

    const links = [
        { to: '/', icon: LayoutDashboard, label: t('dashboard') },
        { to: '/findings', icon: FileText, label: t('findings') },
        { to: '/rules', icon: ShieldAlert, label: t('rules') },
        { to: '/organizations', icon: Building, label: t('organizations') },
        { to: '/allowlists', icon: ShieldCheck, label: t('allowlists') },
        { to: '/alerts', icon: Bell, label: t('alerts') },
        { to: '/validators', icon: ShieldCheck, label: t('validators') || 'Validators' },
        { to: '/validations', icon: ShieldCheck, label: t('verifiedCredentials') || 'Results' },
        { to: '/settings', icon: Settings, label: t('settings') },
    ];

    return (
        <motion.div
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="w-64 h-screen fixed left-0 top-0 bg-white border-r border-slate-200 flex flex-col z-50"
        >
            <div className="p-6 flex items-center space-x-3 border-b border-slate-200">
                <div className="p-2 bg-indigo-500/10 rounded-lg">
                    <Activity className="w-6 h-6 text-indigo-500" />
                </div>
                <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
                    LeakMonitor
                </span>
            </div>

            <nav className="flex-1 p-4 space-y-2">
                {links.map((link) => (
                    <NavLink
                        key={link.to}
                        to={link.to}
                        className={({ isActive }) => clsx(
                            "flex items-center space-x-3 px-4 py-3 rounded-lg transition-all duration-200 group",
                            isActive
                                ? "bg-indigo-50 text-indigo-600 border border-indigo-100"
                                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        )}
                    >
                        <link.icon className="w-5 h-5" />
                        <span className="font-medium">{link.label}</span>
                        {/* Active Indicator */}
                        <div className="ml-auto opacity-0 group-[.active]:opacity-100">
                            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                        </div>
                    </NavLink>
                ))}
            </nav>

            <div className="p-4 border-t border-slate-200 space-y-4">
                <LanguageSwitcher />
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500 mb-2">{t('systemStatus')}</p>
                    <div className="flex items-center space-x-2">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                        <span className="text-sm text-slate-600">{t('operational')}</span>
                    </div>
                </div>
            </div>
        </motion.div>
    );
};

export default Sidebar;
