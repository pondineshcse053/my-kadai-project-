import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ShoppingBag, ArrowLeft, Plus, Trash2
} from 'lucide-react';
import { Supplier, Product } from '../../types';
import { purchaseService, supplierService, productService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

interface POItemRow {
  product_id: number;
  quantity: number;
  cost_price: number;
  selling_price: number;
  tax: number;
  unit: string;
}

export const PurchaseCreate: React.FC = () => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [supplierId, setSupplierId] = useState<number | ''>('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [discount, setDiscount] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [markReceived, setMarkReceived] = useState(true); // default to receiving immediately to auto-restock

  // PO Items list
  const [items, setItems] = useState<POItemRow[]>([
    { product_id: 0, quantity: 1, cost_price: 0, selling_price: 0, tax: 0, unit: 'piece' }
  ]);

  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadInitialData = async () => {
    try {
      const [supData, prodData] = await Promise.all([
        supplierService.list(undefined, 'active'), // only active suppliers
        productService.list()
      ]);
      setSuppliers(supData);
      setProducts(prodData);
      
      if (supData.length > 0) {
        setSupplierId(supData[0].id);
      }
    } catch (err) {
      console.error('Failed to load PO creation dependencies:', err);
      showToast('Failed to initialize PO page assets.', 'error');
      navigate('/admin/purchases');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const handleAddItemRow = () => {
    setItems([
      ...items,
      { product_id: 0, quantity: 1, cost_price: 0, selling_price: 0, tax: 0, unit: 'piece' }
    ]);
  };

  const handleRemoveItemRow = (idx: number) => {
    if (items.length === 1) {
      showToast('A purchase invoice must contain at least one product line.', 'warning');
      return;
    }
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleItemFieldChange = (idx: number, field: keyof POItemRow, value: any) => {
    const updated = [...items];
    
    if (field === 'product_id') {
      const prodId = parseInt(value) || 0;
      const selectedProd = products.find(p => p.id === prodId);
      
      updated[idx] = {
        product_id: prodId,
        quantity: updated[idx].quantity,
        cost_price: selectedProd?.cost_price || selectedProd?.price || 0,
        selling_price: selectedProd?.price || 0,
        tax: 0, // default tax
        unit: selectedProd?.unit || 'piece'
      };
    } else {
      updated[idx] = {
        ...updated[idx],
        [field]: value
      };
    }
    setItems(updated);
  };

  // Inline Calculations
  const calculateRowSubtotal = (row: POItemRow) => {
    const cost = row.quantity * row.cost_price;
    const taxAmount = cost * (row.tax / 100);
    return cost + taxAmount;
  };

  const calculatePOTotals = () => {
    let grossCost = 0;
    let totalTax = 0;

    items.forEach(row => {
      const cost = row.quantity * row.cost_price;
      const taxAmount = cost * (row.tax / 100);
      grossCost += cost;
      totalTax += taxAmount;
    });

    const totalAmount = Math.max(grossCost + totalTax - discount, 0);

    return {
      grossCost,
      totalTax,
      totalAmount
    };
  };

  const { grossCost, totalTax, totalAmount } = calculatePOTotals();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      showToast('Please select a supplier.', 'error');
      return;
    }

    // Validation
    const invalidItem = items.find(it => it.product_id === 0 || it.quantity <= 0 || it.cost_price < 0);
    if (invalidItem) {
      showToast('Please select products and fill in valid quantities/cost values.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        supplier_id: supplierId,
        purchase_date: new Date(purchaseDate).toISOString(),
        invoice_number: invoiceNumber || undefined,
        discount,
        tax: totalTax,
        total_amount: totalAmount,
        status: markReceived ? 'Received' : 'Draft',
        notes: notes || undefined,
        items: items.map(it => ({
          product_id: it.product_id,
          quantity: it.quantity,
          cost_price: it.cost_price,
          selling_price: it.selling_price,
          tax: it.tax
        }))
      };

      await purchaseService.create(payload);
      showToast(
        markReceived 
          ? 'Purchase order received! Products stock counts increased.' 
          : 'PO created as Draft invoice.', 
        'success'
      );
      navigate('/admin/purchases');
    } catch (err: any) {
      console.error('Failed to submit purchase order:', err);
      showToast(err.response?.data?.detail || 'Failed to register purchase invoice.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading message="Preparing PO builder..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex justify-between items-center bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <button
            onClick={() => navigate('/admin/purchases')}
            className="flex items-center gap-1 text-xs font-bold text-gray-400 hover:text-emerald-600 transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Invoices
          </button>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-emerald-600" />
            Build Purchase Invoice
          </h1>
          <p className="text-xs text-slate-400">
            Log incoming deliveries, record custom cost prices, and calculate margins dynamically
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Section: Items Editor */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-6 lg:col-span-2">
          <h3 className="font-extrabold text-slate-800 text-sm border-b border-slate-50 pb-3 flex justify-between items-center">
            Invoice Items List
            <button
              type="button"
              onClick={handleAddItemRow}
              className="flex items-center gap-1 text-[11px] bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold px-2.5 py-1 rounded-lg border border-emerald-100 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Product Line
            </button>
          </h3>

          <div className="space-y-4">
            {items.map((row, idx) => (
              <div 
                key={idx} 
                className="p-4 bg-slate-50 rounded-2xl border border-slate-100/50 space-y-3 relative"
              >
                {/* Remove button */}
                <button
                  type="button"
                  onClick={() => handleRemoveItemRow(idx)}
                  className="absolute right-4 top-4 text-gray-450 hover:text-rose-600 transition-colors cursor-pointer"
                  title="Remove Line"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Product */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-450 uppercase">Select Product *</label>
                    <select
                      required
                      value={row.product_id || ''}
                      onChange={(e) => handleItemFieldChange(idx, 'product_id', e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="">-- Choose Product --</option>
                      {products.map(prod => (
                        <option key={prod.id} value={prod.id}>
                          {prod.name} ({prod.stock_quantity} {prod.unit} in stock)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quantity */}
                  <div className="space-y-1 max-w-[150px]">
                    <label className="block text-[10px] font-bold text-gray-455 uppercase">Qty Purchased *</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        required
                        min="1"
                        value={row.quantity}
                        onChange={(e) => handleItemFieldChange(idx, 'quantity', parseInt(e.target.value) || 1)}
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      <span className="text-xs font-bold text-slate-400">{row.unit}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {/* Cost Price */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-450 uppercase">PO Unit Cost (₹) *</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={row.cost_price || ''}
                      onChange={(e) => handleItemFieldChange(idx, 'cost_price', parseFloat(e.target.value) || 0)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
                    />
                  </div>

                  {/* Selling Price */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-450 uppercase">Customer Price (₹) *</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={row.selling_price || ''}
                      onChange={(e) => handleItemFieldChange(idx, 'selling_price', parseFloat(e.target.value) || 0)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
                    />
                  </div>

                  {/* Tax */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-450 uppercase">GST Tax (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={row.tax}
                      onChange={(e) => handleItemFieldChange(idx, 'tax', parseFloat(e.target.value) || 0)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
                      placeholder="e.g. 5"
                    />
                  </div>
                </div>

                {/* Subtotal preview */}
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 pt-1">
                  <span>Margin estimate: <span className="font-bold text-emerald-600">
                    {row.selling_price > 0 ? `${(((row.selling_price - row.cost_price) / row.selling_price) * 100).toFixed(0)}%` : '0%'}
                  </span></span>
                  <span>Row Total: <strong className="text-slate-850">₹{calculateRowSubtotal(row).toFixed(2)}</strong></span>
                </div>

              </div>
            ))}
          </div>
        </div>

        {/* Right Section: PO Settings & Summary */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-6 lg:col-span-1 h-fit">
          <h3 className="font-extrabold text-slate-800 text-sm border-b border-slate-50 pb-3">
            Invoice Summary
          </h3>

          <div className="space-y-4">
            {/* Supplier */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-400 uppercase">Select Supplier Vendor *</label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(parseInt(e.target.value) || '')}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold text-gray-700 focus:outline-none cursor-pointer"
              >
                {suppliers.map(sup => (
                  <option key={sup.id} value={sup.id}>{sup.name} ({sup.company_name || 'N/A'})</option>
                ))}
                {suppliers.length === 0 && (
                  <option value="">No suppliers registered!</option>
                )}
              </select>
            </div>

            {/* PO Date */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-400 uppercase">Invoice Date *</label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 font-bold focus:outline-none"
              />
            </div>

            {/* Invoice Number */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-400 uppercase">Supplier Invoice #</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none"
                placeholder="e.g. INV-9981"
              />
            </div>

            {/* Discount */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-400 uppercase">Special Discount (₹)</label>
              <input
                type="number"
                min="0"
                value={discount || ''}
                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 font-bold focus:outline-none"
                placeholder="e.g. 100"
              />
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-400 uppercase">Purchase Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none"
                placeholder="e.g. Special bulk pricing"
              />
            </div>

            {/* Auto restock switch */}
            <div className="pt-2 border-t border-slate-50 flex items-center justify-between text-xs font-semibold text-slate-600">
              <div className="space-y-0.5">
                <span className="block text-slate-800 font-bold">Auto-Restock Products</span>
                <span className="text-[10px] text-gray-400 block font-normal">Increase inventory stock immediately</span>
              </div>
              <input
                type="checkbox"
                checked={markReceived}
                onChange={(e) => setMarkReceived(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 border-gray-300 focus:ring-emerald-500 cursor-pointer"
              />
            </div>

            {/* Summary Calculations */}
            <div className="border-t border-slate-50 pt-4 space-y-2.5 text-xs font-semibold text-slate-500">
              <div className="flex justify-between">
                <span>Gross PO Cost:</span>
                <span className="text-slate-850">₹{grossCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Total GST Taxes:</span>
                <span className="text-slate-850">₹{totalTax.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount:</span>
                  <span>- ₹{discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-black text-slate-900">
                <span>Net PO Total:</span>
                <span className="text-emerald-700 text-base">₹{totalAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className="pt-4 flex gap-2 w-full">
              <button
                type="button"
                onClick={() => navigate('/admin/purchases')}
                className="flex-1 px-4 py-2.5 border border-gray-200 bg-white rounded-xl text-gray-500 text-xs font-bold cursor-pointer text-center"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs shadow-md cursor-pointer text-center"
              >
                {submitting ? 'Saving...' : 'Submit PO'}
              </button>
            </div>

          </div>
        </div>

      </form>

    </div>
  );
};
export default PurchaseCreate;
