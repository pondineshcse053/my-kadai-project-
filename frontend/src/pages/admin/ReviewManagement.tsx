import React, { useState, useEffect } from 'react';
import { MessageSquare, Eye, EyeOff, Trash2, Star, Search, Filter } from 'lucide-react';
import { Review } from '../../types';
import { reviewService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const ReviewManagement: React.FC = () => {
  const { showToast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<number | string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'hidden' | 'visible'>('all');

  const fetchReviews = async () => {
    try {
      const data = await reviewService.listAll();
      setReviews(data);
    } catch (err) {
      console.error(err);
      showToast('Failed to retrieve product reviews.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleToggleHide = async (review: Review) => {
    try {
      const updated = await reviewService.toggleHide(review.id);
      setReviews(reviews.map(r => r.id === review.id ? updated : r));
      showToast(`Review by ${review.user?.name} is now ${updated.is_hidden ? 'hidden' : 'visible'}.`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to change review visibility.', 'error');
    }
  };

  const handleDelete = async (id: number, reviewer: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete the review by '${reviewer}'?`)) return;
    try {
      await reviewService.deleteAdmin(id);
      setReviews(reviews.filter(r => r.id !== id));
      showToast(`Review by '${reviewer}' deleted permanently.`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to delete review.', 'error');
    }
  };

  // Perform client-side filter
  const filteredReviews = reviews.filter((rev) => {
    const matchesSearch = 
      (rev.user?.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rev.product?.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rev.comment || '').toLowerCase().includes(searchQuery.toLowerCase());
      
    const matchesRating = ratingFilter === 'all' || rev.rating === parseInt(ratingFilter as string);
    
    const matchesStatus = 
      statusFilter === 'all' || 
      (statusFilter === 'hidden' && rev.is_hidden) ||
      (statusFilter === 'visible' && !rev.is_hidden);

    return matchesSearch && matchesRating && matchesStatus;
  });

  if (loading) {
    return <Loading message="Opening customer reviews panel..." />;
  }

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-emerald-600" />
          Product Reviews Moderation
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Monitor customer ratings, inspect comments, hide inappropriate postings, and manage review feedback
        </p>
      </div>

      {/* Filters bar */}
      <div className="bg-white border border-gray-100 p-5 rounded-3xl shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        
        {/* Search */}
        <div className="relative w-full md:max-w-xs">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search reviewer, product, comment..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="block w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold text-slate-700"
          />
        </div>

        {/* Filters dropdowns */}
        <div className="flex flex-wrap w-full md:w-auto gap-3 items-center justify-end">
          <div className="flex items-center gap-1.5 text-slate-400 text-xs font-bold uppercase tracking-wider">
            <Filter className="w-4 h-4" />
            <span>Filters:</span>
          </div>

          {/* Rating */}
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
          >
            <option value="all">All Stars</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="visible">Visible Only</option>
            <option value="hidden">Hidden Only</option>
          </select>
        </div>

      </div>

      {/* Reviews Table */}
      <div className="bg-white border border-gray-150 rounded-3xl shadow-sm overflow-hidden p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-500 font-medium">
            <thead>
              <tr className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">
                <th className="py-3 px-2">Reviewer</th>
                <th className="py-3">Product Name</th>
                <th className="py-3">Rating</th>
                <th className="py-3 max-w-xs">Customer Comment</th>
                <th className="py-3">Date Posted</th>
                <th className="py-3 text-center">Visible</th>
                <th className="py-3 pr-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredReviews.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-xs text-slate-400">
                    No matching reviews found.
                  </td>
                </tr>
              ) : (
                filteredReviews.map((rev) => (
                  <tr key={rev.id} className={`hover:bg-slate-55/10 ${rev.is_hidden ? 'bg-rose-500/5' : ''}`}>
                    <td className="py-4 px-2 font-bold text-slate-800">
                      {rev.user?.name}
                      <span className="text-[10px] text-slate-450 block font-semibold">{rev.user?.email}</span>
                    </td>
                    <td className="py-4 font-semibold text-slate-700">
                      {rev.product?.name}
                    </td>
                    <td className="py-4">
                      <div className="flex text-amber-400">
                        {[...Array(5)].map((_, i) => (
                          <Star 
                            key={i} 
                            className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`} 
                          />
                        ))}
                      </div>
                    </td>
                    <td className="py-4 max-w-xs text-xs font-semibold leading-relaxed text-slate-600 break-words">
                      {rev.comment || <span className="text-slate-400 italic">No comment text</span>}
                    </td>
                    <td className="py-4 text-xs font-semibold text-slate-500">
                      {new Date(rev.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-4 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${
                        rev.is_hidden 
                          ? 'bg-rose-100 text-rose-800 border border-rose-200' 
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}>
                        {rev.is_hidden ? 'Hidden' : 'Visible'}
                      </span>
                    </td>
                    <td className="py-4 pr-2 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleToggleHide(rev)}
                          className="p-1.5 border border-slate-100 hover:bg-slate-50 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer transition-all"
                          title={rev.is_hidden ? 'Show Review' : 'Hide Review'}
                        >
                          {rev.is_hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => handleDelete(rev.id, rev.user?.name || 'Customer')}
                          className="p-1.5 border border-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-650 rounded-lg cursor-pointer transition-all"
                          title="Delete Permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

export default ReviewManagement;
