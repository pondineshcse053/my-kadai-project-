import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Package, SlidersHorizontal } from 'lucide-react';
import { Product, Category } from '../types';
import { productService, categoryService } from '../services/api';
import { ProductCard } from '../components/customer/ProductCard';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';

export const ProductListing: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category');
  
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'all');
  const [sortBy, setSortBy] = useState<string>('default');
  const [loading, setLoading] = useState(true);

  // Sync category state with search parameters
  useEffect(() => {
    const catParam = searchParams.get('category');
    setSelectedCategory(catParam || 'all');
  }, [searchParams]);

  useEffect(() => {
    const loadFiltersAndProducts = async () => {
      setLoading(true);
      try {
        const [cats, prods] = await Promise.all([
          categoryService.list(false),
          productService.list({ 
            category_id: selectedCategory !== 'all' ? parseInt(selectedCategory) : undefined,
            all_status: false 
          })
        ]);
        setCategories(cats);
        setProducts(prods);
      } catch (err) {
        console.error('Failed to load listing data:', err);
      } finally {
        setLoading(false);
      }
    };
    loadFiltersAndProducts();
  }, [selectedCategory]);

  const handleCategoryChange = (catId: string) => {
    if (catId === 'all') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', catId);
    }
    setSearchParams(searchParams);
    setSelectedCategory(catId);
  };

  // Sort and filter logic
  const getSortedProducts = () => {
    let list = [...products];
    
    if (sortBy === 'price-asc') {
      list.sort((a, b) => {
        const priceA = a.discount_price !== null && a.discount_price !== undefined ? a.discount_price : a.price;
        const priceB = b.discount_price !== null && b.discount_price !== undefined ? b.discount_price : b.price;
        return priceA - priceB;
      });
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => {
        const priceA = a.discount_price !== null && a.discount_price !== undefined ? a.discount_price : a.price;
        const priceB = b.discount_price !== null && b.discount_price !== undefined ? b.discount_price : b.price;
        return priceB - priceA;
      });
    } else if (sortBy === 'discount') {
      list.sort((a, b) => {
        const discA = a.discount_price ? (a.price - a.discount_price) : 0;
        const discB = b.discount_price ? (b.price - b.discount_price) : 0;
        return discB - discA;
      });
    }
    
    return list;
  };

  const sortedProducts = getSortedProducts();

  if (loading) {
    return <Loading message="Sorting the shelves..." fullScreen />;
  }

  const selectedCategoryName = selectedCategory === 'all' 
    ? 'All Groceries' 
    : categories.find(c => c.id.toString() === selectedCategory)?.name || 'Category';

  return (
    <div className="space-y-6 pb-16">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-800 tracking-tight">
            {selectedCategoryName}
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Showing {sortedProducts.length} items found
          </p>
        </div>

        {/* Sort and Filter controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Category Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider hidden sm:inline">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
            >
              <option value="all">All Categories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id.toString()}>{cat.name}</option>
              ))}
            </select>
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-gray-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
            >
              <option value="default">Default Sort</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="discount">Biggest Savings</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {sortedProducts.length === 0 ? (
        <EmptyState
          title="No Products Found"
          description="We couldn't find any active products in this category at the moment. Please select another category or check back later."
          icon={Package}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {sortedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

    </div>
  );
};
export default ProductListing;
