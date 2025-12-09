import React from 'react';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
    title: string;
    value: string | number;
    icon: LucideIcon;
    trend?: string;
    color?: string;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, icon: Icon, trend, color = "indigo" }) => {
    return (
        <motion.div
            whileHover={{ y: -5 }}
            className="glass-card p-6 relative overflow-hidden group"
        >
            <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity`}>
                <Icon className="w-24 h-24" />
            </div>

            <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-lg bg-${color}-50 text-${color}-600 ring-1 ring-${color}-100`}>
                        <Icon className="w-6 h-6" />
                    </div>
                    {trend && (
                        <span className="text-xs font-medium px-2 py-1 rounded-full bg-green-50 text-green-700 border border-green-200">
                            {trend}
                        </span>
                    )}
                </div>

                <h3 className="text-slate-500 text-sm font-medium mb-1">{title}</h3>
                <p className="text-3xl font-bold text-slate-800">{value}</p>
            </div>
        </motion.div>
    );
};

export default StatCard;
