import React, { useState, useEffect } from 'react';
import { 
  Sparkles, TrendingUp, TrendingDown, Building2, 
  ShoppingBag, ShieldCheck, 
  RefreshCw, ArrowRight, Award, Zap
} from 'lucide-react';
import { businessInsightsService } from '../../services/api';
import { AIBusinessInsightsResponse, ActionableRecommendationItem } from '../../types';
import { useNavigate } from 'react-router-dom';

export const AIBusinessInsights: React.FC = () => {
  const [insights, setInsights] = useState<AIBusinessInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchInsights();
  }, []);

  const fetchInsights = async () => {
    try {
      setLoading(true);
      const data = await businessInsightsService.getInsights();
      setInsights(data);
    } catch (err) {
      console.error('Failed to load AI business insights:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteAction = (rec: ActionableRecommendationItem) => {
    if (rec.category === 'STOCK_TRANSFER') {
      navigate('/admin/stock-transfers');
    } else if (rec.category === 'EXPIRY_CLEARANCE') {
      navigate('/admin/batches');
    } else if (rec.category === 'RESTOCK') {
      navigate('/admin/purchases');
    } else {
      alert(`Action '${rec.title}' acknowledged.`);
    }
  };

  const getUrgencyBadge = (urgency: string) => {
    switch (urgency) {
      case 'HIGH':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">HIGH PRIORITY</span>;
      case 'MEDIUM':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">MEDIUM</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">OPPORTUNITY</span>;
    }
  };

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-cyan-500/10 text-cyan-400 rounded-xl border border-cyan-500/20">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">AI Business Insights & Recommendations</h1>
              <p className="text-sm text-slate-400">Autonomous business intelligence, branch cross-telemetry, and inventory optimization recommendations</p>
            </div>
          </div>
        </div>
        <button
          onClick={fetchInsights}
          className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Insights
        </button>
      </div>

      {loading ? (
        <div className="p-16 text-center text-slate-400 bg-slate-800/40 rounded-3xl border border-slate-800">
          Generating AI business intelligence metrics...
        </div>
      ) : !insights ? (
        <div className="p-16 text-center text-slate-400 bg-slate-800/40 rounded-3xl border border-slate-800">
          Insufficient operational data to generate business insights yet.
        </div>
      ) : (
        <div className="space-y-8">
          
          {/* Executive AI Narrative Banner */}
          <div className="relative overflow-hidden p-6 rounded-3xl bg-gradient-to-r from-cyan-950/60 via-slate-900/90 to-indigo-950/60 border border-cyan-500/30 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-cyan-500/20 text-cyan-400 rounded-2xl border border-cyan-500/30 shrink-0">
                <Zap className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white text-base">Executive AI Operations Briefing</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/20 text-cyan-300">REAL-TIME SQL</span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {insights.ai_summary_narrative}
                </p>
              </div>
            </div>
          </div>

          {/* Month-over-Month Growth Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-5 bg-slate-800/60 border border-slate-700 rounded-2xl">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Monthly Sales Growth</span>
                {insights.monthly_sales_growth_pct >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-rose-400" />
                )}
              </div>
              <div className={`text-2xl font-bold ${insights.monthly_sales_growth_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {insights.monthly_sales_growth_pct >= 0 ? '+' : ''}{insights.monthly_sales_growth_pct}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Revenue: ₹{insights.total_store_revenue_mtd.toLocaleString()} MTD
              </div>
            </div>

            <div className="p-5 bg-slate-800/60 border border-slate-700 rounded-2xl">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Gross Profit Growth</span>
                <TrendingUp className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-bold text-cyan-400">
                {insights.monthly_profit_growth_pct >= 0 ? '+' : ''}{insights.monthly_profit_growth_pct}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Gross Profit: ₹{insights.total_gross_profit_mtd.toLocaleString()}
              </div>
            </div>

            <div className="p-5 bg-slate-800/60 border border-slate-700 rounded-2xl">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Top Category Volume</span>
                <ShoppingBag className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-xl font-bold text-white truncate">
                {insights.top_selling_category || 'Groceries'}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Highest turnover category
              </div>
            </div>

            <div className="p-5 bg-slate-800/60 border border-slate-700 rounded-2xl">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Supplier Concentration</span>
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-xl font-bold text-white truncate">
                {insights.top_supplier_name || 'Direct Wholesale'}
              </div>
              <div className="text-[11px] text-indigo-400 mt-1">
                {insights.top_supplier_share_pct}% procurement share
              </div>
            </div>
          </div>

          {/* Actionable Recommendations Grid */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-lg text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" />
                  Prescriptive Recommendations ({insights.actionable_recommendations?.length || 0})
                </h3>
                <p className="text-xs text-slate-400">High-impact actions to optimize working capital and store sales</p>
              </div>
            </div>

            {insights.actionable_recommendations?.length === 0 ? (
              <div className="p-8 bg-slate-800/40 border border-slate-800 rounded-2xl text-center text-xs text-slate-400">
                All inventory and branch balances are currently operating within optimal thresholds!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {insights.actionable_recommendations?.map((rec) => (
                  <div
                    key={rec.recommendation_id}
                    className="p-5 bg-slate-800/60 border border-slate-700 rounded-2xl flex flex-col justify-between space-y-4 hover:border-slate-600 transition"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-slate-400">{rec.category}</span>
                        {getUrgencyBadge(rec.urgency)}
                      </div>
                      <h4 className="font-bold text-white text-base">{rec.title}</h4>
                      <p className="text-xs text-slate-300 leading-relaxed">{rec.reason}</p>
                    </div>

                    <div className="pt-3 border-t border-slate-700/60 space-y-3">
                      <div className="text-xs text-emerald-400 font-medium flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>Impact: {rec.estimated_impact}</span>
                      </div>

                      <button
                        onClick={() => handleExecuteAction(rec)}
                        className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-xl transition"
                      >
                        <span>{rec.suggested_action}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Branch Performance Comparison Matrix */}
          <div>
            <h3 className="font-bold text-lg text-white mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-400" />
              Multi-Branch Performance Matrix
            </h3>

            <div className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 border-b border-slate-700 font-medium">
                    <tr>
                      <th className="p-4">Branch</th>
                      <th className="p-4">Code</th>
                      <th className="p-4">Revenue (MTD)</th>
                      <th className="p-4">Gross Profit</th>
                      <th className="p-4">Stock Valuation</th>
                      <th className="p-4">Orders</th>
                      <th className="p-4 text-right">Performance Rank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {insights.branch_comparisons?.map((b, idx) => (
                      <tr key={b.branch_id} className="hover:bg-slate-800/60 transition">
                        <td className="p-4 font-semibold text-white">
                          {b.branch_name}
                        </td>
                        <td className="p-4 font-mono text-slate-400">
                          {b.branch_code}
                        </td>
                        <td className="p-4 font-bold text-emerald-400">
                          ₹{b.sales.toLocaleString()}
                        </td>
                        <td className="p-4 font-bold text-cyan-400">
                          ₹{b.profit.toLocaleString()}
                        </td>
                        <td className="p-4 font-medium text-slate-300">
                          ₹{b.stock_value.toLocaleString()}
                        </td>
                        <td className="p-4 text-slate-300">
                          {b.orders_count} orders
                        </td>
                        <td className="p-4 text-right">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            idx === 0
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-slate-800 text-slate-400'
                          }`}>
                            {idx === 0 ? '🏆 TOP PERFORMER' : `RANK #${idx + 1}`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

        </div>
      )}

    </div>
  );
};

export default AIBusinessInsights;
