import React from 'react';

interface LoadingProps {
  message?: string;
  fullScreen?: boolean;
}

export const Loading: React.FC<LoadingProps> = ({ 
  message = 'Loading groceries, please wait...', 
  fullScreen = false 
}) => {
  const containerClass = fullScreen 
    ? 'fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center'
    : 'py-12 flex flex-col items-center justify-center w-full';

  return (
    <div className={containerClass}>
      <div className="relative flex items-center justify-center">
        {/* Large rotating gradient border */}
        <div className="w-16 h-16 rounded-full border-4 border-transparent border-t-emerald-600 border-r-amber-500 animate-spin"></div>
        {/* Small reverse rotating border */}
        <div className="absolute w-10 h-10 rounded-full border-4 border-transparent border-b-emerald-600 border-l-amber-500 animate-spin [animation-duration:1s] [animation-direction:reverse]"></div>
      </div>
      {message && (
        <p className="mt-4 text-sm font-semibold text-gray-500 tracking-wide animate-pulse">
          {message}
        </p>
      )}
    </div>
  );
};
export default Loading;
