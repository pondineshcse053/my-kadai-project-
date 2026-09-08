import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Category } from '../../types';
import { SafeImage } from '../common/SafeImage';

interface CategoryCardProps {
  category: Category;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ category }) => {
  return (
    <Link 
      to={`/products?category=${category.id}`}
      className="group bg-white border border-gray-100 p-4 rounded-3xl flex items-center gap-4 hover:shadow-xl hover:border-emerald-100 transition-all duration-300 transform hover:-translate-y-1"
    >
      {/* Category Image */}
      <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gray-50 flex-shrink-0 relative">
        <SafeImage
          type="category"
          contextName={category.name}
          src={category.image_url}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
        />
      </div>

      {/* Category Details */}
      <div className="flex-grow min-w-0">
        <h4 className="font-bold text-gray-800 text-sm sm:text-base truncate group-hover:text-emerald-600 transition-colors">
          {category.name}
        </h4>
        {category.description && (
          <p className="text-xs text-gray-400 truncate mt-0.5">
            {category.description}
          </p>
        )}
        <p className="text-xs font-bold text-emerald-600 mt-1">
          {category.product_count ?? 0} {category.product_count === 1 ? 'Product' : 'Products'}
        </p>
      </div>

      {/* Action Chevron */}
      <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center text-gray-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-all flex-shrink-0">
        <ChevronRight className="w-4 h-4" />
      </div>

    </Link>
  );
};
export default CategoryCard;
