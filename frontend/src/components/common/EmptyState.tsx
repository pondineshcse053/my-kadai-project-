import React from 'react';
import { LucideIcon, FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: LucideIcon;
  actionLabel?: string;
  actionPath?: string;
  onActionClick?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon: Icon = FileQuestion,
  actionLabel,
  actionPath,
  onActionClick
}) => {
  return (
    <div className="text-center py-16 px-4 bg-white border border-gray-100 rounded-3xl max-w-lg mx-auto shadow-sm flex flex-col items-center">
      <div className="bg-amber-50 p-4 rounded-2xl text-amber-500 mb-4 animate-bounce [animation-duration:3s]">
        <Icon className="w-10 h-10" />
      </div>
      <h3 className="text-lg font-bold text-gray-800">{title}</h3>
      <p className="text-sm text-gray-500 mt-2 max-w-sm">{description}</p>
      
      {(actionLabel && (actionPath || onActionClick)) && (
        <div className="mt-6">
          {actionPath ? (
            <Link
              to={actionPath}
              className="inline-flex items-center justify-center px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-600/10 transition-colors"
            >
              {actionLabel}
            </Link>
          ) : (
            <button
              onClick={onActionClick}
              className="inline-flex items-center justify-center px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-600/10 transition-colors"
            >
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
export default EmptyState;
