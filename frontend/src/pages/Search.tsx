import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, PackageSearch } from 'lucide-react';
import { Product } from '../types';
import { productService } from '../services/api';
import { ProductCard } from '../components/customer/ProductCard';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';

export const Search: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  
  const [searchInput, setSearchInput] = useState(query);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchResults = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setProducts([]);
      return;
    }
    setLoading(true);
    try {
      const results = await productService.list({ search: searchQuery, all_status: false });
      setProducts(results);
    } catch (err) {
      console.error('Failed to fetch search results:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults(query);
    setSearchInput(query);
  }, [query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSearchParams({ q: searchInput.trim() });
    } else {
      searchParams.delete('q');
      setSearchParams(searchParams);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      
      {/* Search Input Card */}
      <div className="bg-white border border-gray-100 p-6 sm:p-10 rounded-3xl shadow-sm text-center max-w-2xl mx-auto space-y-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 tracking-tight">
          Search Groceries & Essentials
        </h1>
        <form onSubmit={handleSearchSubmit} className="relative rounded-2xl overflow-hidden border border-gray-200 focus-within:ring-2 focus-within:ring-emerald-500 focus-within:border-transparent transition-all flex">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400">
            <SearchIcon className="w-5 h-5" />
          </div>
          <input
            type="text"
            placeholder="Search fruits, wheat, milk, biscuits..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="block w-full pl-12 pr-4 py-3.5 bg-gray-50 focus:bg-white text-sm focus:outline-none text-gray-700"
          />
          <button
            type="submit"
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 text-sm transition-colors border-l border-emerald-700"
          >
            Search
          </button>
        </form>
      </div>

      {/* Results Section */}
      <div className="space-y-4">
        {loading ? (
          <Loading message={`Searching for "${searchInput}"...`} />
        ) : query ? (
          <>
            <div className="flex justify-between items-center px-2">
              <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">
                Search Results for "{query}"
              </h2>
              <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-1 rounded-lg">
                {products.length} items found
              </span>
            </div>

            {products.length === 0 ? (
              <EmptyState
                title="No Groceries Found"
                description={`We couldn't find any products matching "${query}". Check your spelling or try searching for staples like "rice", "dal", "milk" or "banana".`}
                icon={PackageSearch}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12 text-gray-400">
            <p className="text-sm">Type in the search bar above to find items in our store.</p>
          </div>
        )}
      </div>

    </div>
  );
};
export default Search;
