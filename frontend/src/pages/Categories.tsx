import React, { useState, useEffect } from 'react';
import { FolderTree } from 'lucide-react';
import { Category } from '../types';
import { categoryService } from '../services/api';
import { CategoryCard } from '../components/customer/CategoryCard';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';

export const Categories: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const cats = await categoryService.list(false); // active only
        setCategories(cats);
      } catch (err) {
        console.error('Failed to load categories:', err);
      } finally {
        setLoading(false);
      }
    };
    loadCategories();
  }, []);

  if (loading) {
    return <Loading message="Opening the aisles..." fullScreen />;
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="text-center max-w-xl mx-auto space-y-2">
        <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight">
          Browse Categories
        </h1>
        <p className="text-sm text-gray-500">
          Find what you need by browsing our handpicked grocery and pantry categories
        </p>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          title="No Categories Available"
          description="We are updating our store aisles at the moment. Please check back shortly."
          icon={FolderTree}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 pt-4">
          {categories.map((category) => (
            <CategoryCard key={category.id} category={category} />
          ))}
        </div>
      )}
    </div>
  );
};
export default Categories;
