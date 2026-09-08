import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  colorClass?: string;
  bgColorClass?: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  label,
  value,
  icon: Icon,
  colorClass = 'text-emerald-600',
  bgColorClass = 'bg-emerald-50'
}) => {
  return (
    <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm flex items-center gap-5 hover:shadow-md transition-all duration-300">
      
      {/* Icon Wrapper */}
      <div className={`p-4 rounded-2xl ${bgColorClass} ${colorClass} flex-shrink-0`}>
        <Icon className="w-6 h-6" />
      </div>

      {/* Stats Data */}
      <div className="min-w-0">
        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">
          {label}
        </p>
        <p className="text-2xl font-extrabold text-gray-800 mt-1 tracking-tight">
          {value}
        </p>
      </div>

    </div>
  );
};
export default StatsCard;
