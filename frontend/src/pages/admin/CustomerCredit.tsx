import React, { useState, useEffect } from 'react';
import { 
  CreditCard, Plus, DollarSign, MessageSquare, Phone, 
  CheckCircle, Search, RefreshCw, X, 
  Send, FileText, UserCheck
} from 'lucide-react';
import { creditService } from '../../services/api';
import { 
  CustomerCreditAccount, CustomerCreditAccountCreate, 
  CreditPaymentCreate, CustomerDueReminderItem 
} from '../../types';

export const CustomerCredit: React.FC = () => {
  const [accounts, setAccounts] = useState<CustomerCreditAccount[]>([]);
  const [reminders, setReminders] = useState<CustomerDueReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'accounts' | 'reminders'>('accounts');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Account for Statement / Repayment
  const [selectedAccount, setSelectedAccount] = useState<CustomerCreditAccount | null>(null);
  
  // Payment Modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentData, setPaymentData] = useState<CreditPaymentCreate>({
    amount: 0,
    payment_method: 'UPI',
    reference_number: '',
    notes: ''
  });
  const [paymentError, setPaymentError] = useState('');
  const [paying, setPaying] = useState(false);

  // Create Account Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createData, setCreateData] = useState<CustomerCreditAccountCreate>({
    customer_name: '',
    customer_phone: '',
    credit_limit: 5000,
    notes: ''
  });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchCreditData();
  }, []);

  const fetchCreditData = async () => {
    try {
      setLoading(true);
      const [accountsData, remindersData] = await Promise.all([
        creditService.list(),
        creditService.getDueReminders()
      ]);
      setAccounts(accountsData);
      setReminders(remindersData);
    } catch (err) {
      console.error('Failed to load credit data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenPayment = (acc: CustomerCreditAccount) => {
    setSelectedAccount(acc);
    setPaymentData({
      amount: acc.current_due,
      payment_method: 'UPI',
      reference_number: '',
      notes: ''
    });
    setPaymentError('');
    setShowPaymentModal(true);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    if (paymentData.amount <= 0) {
      setPaymentError('Payment amount must be greater than 0.');
      return;
    }
    if (paymentData.amount > selectedAccount.current_due) {
      setPaymentError(`Payment amount cannot exceed outstanding due of ₹${selectedAccount.current_due.toFixed(2)}.`);
      return;
    }

    setPaying(true);
    setPaymentError('');
    try {
      await creditService.recordPayment(selectedAccount.id, paymentData);
      setShowPaymentModal(false);
      await fetchCreditData();
    } catch (err: any) {
      setPaymentError(err.response?.data?.detail || 'Failed to record credit payment.');
    } finally {
      setPaying(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError('');
    try {
      await creditService.create(createData);
      setShowCreateModal(false);
      await fetchCreditData();
    } catch (err: any) {
      setCreateError(err.response?.data?.detail || 'Failed to register customer credit account.');
    } finally {
      setCreating(false);
    }
  };

  const totalOutstandingDue = accounts.reduce((acc, curr) => acc + curr.current_due, 0);
  const totalCreditLimit = accounts.reduce((acc, curr) => acc + curr.credit_limit, 0);

  const filteredAccounts = accounts.filter(a =>
    a.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.customer_phone.includes(searchQuery)
  );

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Customer Credit / Udhar Management</h1>
              <p className="text-sm text-slate-400">Manage customer credit limits, outstanding balances, repayments, and WhatsApp due reminders</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchCreditData}
            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition"
            title="Refresh"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-medium rounded-xl shadow-lg shadow-rose-600/20 transition"
          >
            <Plus className="w-5 h-5" />
            Register Credit Customer
          </button>
        </div>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div className="p-4 bg-slate-800/60 border border-rose-500/30 rounded-2xl">
          <div className="flex items-center justify-between text-xs text-rose-400 mb-1">
            <span className="font-semibold">Total Outstanding Udhar</span>
            <DollarSign className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400">₹{totalOutstandingDue.toLocaleString()}</div>
          <div className="text-[11px] text-rose-400/70 mt-1">{reminders.length} customer(s) with pending dues</div>
        </div>

        <div className="p-4 bg-slate-800/60 border border-slate-700 rounded-2xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-semibold">Total Credit Extended</span>
            <CreditCard className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-white">₹{totalCreditLimit.toLocaleString()}</div>
          <div className="text-[11px] text-slate-400 mt-1">Across {accounts.length} registered accounts</div>
        </div>

        <div className="p-4 bg-slate-800/60 border border-emerald-500/30 rounded-2xl">
          <div className="flex items-center justify-between text-xs text-emerald-400 mb-1">
            <span className="font-semibold">Available Credit Buffer</span>
            <CheckCircle className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400">
            ₹{(totalCreditLimit - totalOutstandingDue).toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-400/70 mt-1">Safe headroom remaining</div>
        </div>

        <div className="p-4 bg-slate-800/60 border border-emerald-500/30 rounded-2xl">
          <div className="flex items-center justify-between text-xs text-emerald-400 mb-1">
            <span className="font-semibold">Active Credit Accounts</span>
            <UserCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white">{accounts.filter(a => a.status === 'active').length}</div>
          <div className="text-[11px] text-slate-400 mt-1">Verified physical store customers</div>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('accounts')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              activeTab === 'accounts'
                ? 'bg-rose-600 text-white shadow'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700'
            }`}
          >
            Credit Accounts ({accounts.length})
          </button>
          <button
            onClick={() => setActiveTab('reminders')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition ${
              activeTab === 'reminders'
                ? 'bg-rose-600 text-white shadow'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            WhatsApp Due Reminders ({reminders.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search customer name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>

      {activeTab === 'accounts' ? (
        /* Accounts Table */
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400 border-b border-slate-700 font-medium">
                <tr>
                  <th className="p-4">Customer</th>
                  <th className="p-4">Phone Number</th>
                  <th className="p-4">Credit Limit</th>
                  <th className="p-4">Outstanding Due</th>
                  <th className="p-4">Available Credit</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">Loading credit accounts...</td>
                  </tr>
                ) : filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">No credit accounts found.</td>
                  </tr>
                ) : (
                  filteredAccounts.map((acc) => (
                    <tr key={acc.id} className="hover:bg-slate-800/60 transition">
                      <td className="p-4 font-semibold text-white">
                        {acc.customer_name}
                      </td>
                      <td className="p-4 text-slate-300">
                        {acc.customer_phone}
                      </td>
                      <td className="p-4 font-medium text-slate-300">
                        ₹{acc.credit_limit.toLocaleString()}
                      </td>
                      <td className="p-4 font-bold text-rose-400">
                        ₹{acc.current_due.toLocaleString()}
                      </td>
                      <td className="p-4 font-medium text-emerald-400">
                        ₹{acc.available_credit.toLocaleString()}
                      </td>
                      <td className="p-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          acc.status === 'active' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-700 text-slate-400'
                        }`}>
                          {acc.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {acc.current_due > 0 && (
                            <button
                              onClick={() => handleOpenPayment(acc)}
                              className="px-3 py-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white rounded-lg border border-emerald-500/30 transition text-xs font-medium"
                            >
                              Record Repayment
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedAccount(acc)}
                            className="p-1.5 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded-lg transition"
                            title="View Statement"
                          >
                            <FileText className="w-4 h-4" />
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
      ) : (
        /* WhatsApp Due Reminders Dashboard */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reminders.length === 0 ? (
            <div className="col-span-2 p-12 bg-slate-800/40 border border-slate-800 rounded-2xl text-center text-slate-400">
              No outstanding dues pending across all customers! 🎉
            </div>
          ) : (
            reminders.map((rem) => (
              <div key={rem.account_id} className="p-5 bg-slate-800/60 border border-slate-700 rounded-2xl space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-white text-base">{rem.customer_name}</h3>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                      <Phone className="w-3.5 h-3.5" />
                      <span>{rem.customer_phone}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Current Due</div>
                    <div className="text-lg font-bold text-rose-400">₹{rem.current_due.toFixed(2)}</div>
                  </div>
                </div>

                <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-slate-300">
                  <span className="font-semibold text-slate-400 block mb-1">Pre-filled WhatsApp Message:</span>
                  <p className="italic">"{rem.whatsapp_message}"</p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {rem.days_overdue > 0 ? `${rem.days_overdue} days since last credit sale` : 'Recent credit purchase'}
                  </span>
                  <a
                    href={rem.whatsapp_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-600/20 transition"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send WhatsApp Reminder
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Record Payment Modal */}
      {showPaymentModal && selectedAccount && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-white">Record Credit Repayment</h3>
                <p className="text-xs text-slate-400">{selectedAccount.customer_name} ({selectedAccount.customer_phone})</p>
              </div>
              <button onClick={() => setShowPaymentModal(false)} className="p-1 text-slate-400 hover:text-white rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              {paymentError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400">
                  {paymentError}
                </div>
              )}

              <div className="p-3.5 bg-slate-800/60 border border-slate-700 rounded-xl flex items-center justify-between text-xs">
                <span className="text-slate-400">Outstanding Due Balance:</span>
                <span className="font-bold text-rose-400 text-sm">₹{selectedAccount.current_due.toFixed(2)}</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Repayment Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={selectedAccount.current_due}
                  required
                  value={paymentData.amount}
                  onChange={(e) => setPaymentData({ ...paymentData, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white font-bold focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Payment Method *</label>
                <select
                  value={paymentData.payment_method}
                  onChange={(e) => setPaymentData({ ...paymentData, payment_method: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-rose-500"
                >
                  <option value="UPI">UPI (Google Pay / PhonePe / Paytm)</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer / NEFT</option>
                  <option value="Card">Credit / Debit Card</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Transaction Ref / Cheque No.</label>
                <input
                  type="text"
                  placeholder="e.g. UPI/20260901/1234"
                  value={paymentData.reference_number || ''}
                  onChange={(e) => setPaymentData({ ...paymentData, reference_number: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paying}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-emerald-600/20 transition disabled:opacity-50"
                >
                  {paying ? 'Processing...' : 'Confirm Repayment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Credit Customer Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-lg text-white">Register Credit Customer</h3>
              <button onClick={() => setShowCreateModal(false)} className="p-1 text-slate-400 hover:text-white rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="p-6 space-y-4">
              {createError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400">
                  {createError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Customer Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={createData.customer_name}
                  onChange={(e) => setCreateData({ ...createData, customer_name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Mobile Phone Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 9876543210"
                  value={createData.customer_phone}
                  onChange={(e) => setCreateData({ ...createData, customer_phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Approved Credit Limit (₹) *</label>
                <input
                  type="number"
                  min="500"
                  step="500"
                  required
                  value={createData.credit_limit}
                  onChange={(e) => setCreateData({ ...createData, credit_limit: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Notes / Address</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Neighborhood grocery regular customer"
                  value={createData.notes || ''}
                  onChange={(e) => setCreateData({ ...createData, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-rose-600/20 transition disabled:opacity-50"
                >
                  {creating ? 'Registering...' : 'Register Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Statement Drawer / Modal */}
      {selectedAccount && !showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-white">{selectedAccount.customer_name}</h3>
                <p className="text-xs text-slate-400">Account Statement & Recent Payments</p>
              </div>
              <button onClick={() => setSelectedAccount(null)} className="p-1 text-slate-400 hover:text-white rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-slate-800/60 border border-slate-700 rounded-xl">
                  <div className="text-xs text-slate-400">Credit Limit</div>
                  <div className="font-bold text-white text-sm mt-0.5">₹{selectedAccount.credit_limit.toLocaleString()}</div>
                </div>
                <div className="p-3 bg-slate-800/60 border border-slate-700 rounded-xl">
                  <div className="text-xs text-slate-400">Current Due</div>
                  <div className="font-bold text-rose-400 text-sm mt-0.5">₹{selectedAccount.current_due.toLocaleString()}</div>
                </div>
                <div className="p-3 bg-slate-800/60 border border-slate-700 rounded-xl">
                  <div className="text-xs text-slate-400">Available</div>
                  <div className="font-bold text-emerald-400 text-sm mt-0.5">₹{selectedAccount.available_credit.toLocaleString()}</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-400 mb-2">Recent Repayments</h4>
                {selectedAccount.recent_payments?.length === 0 ? (
                  <div className="p-4 bg-slate-800/40 border border-slate-800 rounded-xl text-center text-xs text-slate-400">
                    No payment history recorded yet.
                  </div>
                ) : (
                  <div className="bg-slate-800/40 border border-slate-800 rounded-xl divide-y divide-slate-800 text-xs">
                    {selectedAccount.recent_payments?.map((p) => (
                      <div key={p.id} className="p-3 flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-white">₹{p.amount.toFixed(2)} via {p.payment_method}</div>
                          <div className="text-[11px] text-slate-400">{new Date(p.payment_date).toLocaleDateString()} {p.reference_number && `• Ref: ${p.reference_number}`}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/10 text-emerald-400 font-semibold">
                          PAID
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => setSelectedAccount(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default CustomerCredit;
