import React, { useState, useEffect, useRef } from 'react';
import { 
  Scan, UploadCloud, FileText, CheckCircle2, AlertTriangle, 
  Trash2, Plus, RefreshCw, X, 
  FileSpreadsheet, Sparkles
} from 'lucide-react';
import { ocrService, supplierService, branchService, productService } from '../../services/api';
import { 
  OCRScanResponse, OCRParsedItem, Supplier, Branch, 
  Product, OCRDocumentResponse 
} from '../../types';

export const InvoiceScanner: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<OCRScanResponse | null>(null);
  const [history, setHistory] = useState<OCRDocumentResponse[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Editable Form Fields for Review
  const [supplierId, setSupplierId] = useState<number | ''>('');
  const [branchId, setBranchId] = useState<number | ''>(1);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<OCRParsedItem[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [confirmationSuccess, setConfirmationSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoadingHistory(true);
      const [suppliersData, branchesData, productsData, historyData] = await Promise.all([
        supplierService.list(),
        branchService.list('active'),
        productService.getAll(),
        ocrService.getHistory()
      ]);
      setSuppliers(suppliersData);
      setBranches(branchesData);
      setProducts(productsData);
      setHistory(historyData);
    } catch (err) {
      console.error('Failed to load initial data:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelected = (selectedFile: File) => {
    setFile(selectedFile);
    setScanResult(null);
    setConfirmationSuccess(null);
    setErrorMessage('');
  };

  const handleStartScan = async () => {
    if (!file) return;
    setScanning(true);
    setErrorMessage('');
    try {
      const res = await ocrService.scanInvoice(file);
      setScanResult(res);
      setSupplierId(res.matched_supplier_id || (suppliers[0]?.id || ''));
      setInvoiceNumber(res.invoice_number || `INV-${Date.now()}`);
      setInvoiceDate(res.invoice_date || new Date().toISOString().split('T')[0]);
      setItems(res.items || []);
      setNotes('Processed via Smart OCR Scanner.');
    } catch (err: any) {
      setErrorMessage(err.response?.data?.detail || 'Failed to scan invoice document.');
    } finally {
      setScanning(false);
    }
  };

  const handleItemChange = (index: number, field: keyof OCRParsedItem, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    // Recalculate total if quantity or cost price changed
    if (field === 'quantity' || field === 'cost_price') {
      const qty = field === 'quantity' ? Number(value) : updated[index].quantity;
      const cost = field === 'cost_price' ? Number(value) : updated[index].cost_price;
      updated[index].total_amount = Number((qty * cost).toFixed(2));
    }
    setItems(updated);
  };

  const handleAddRow = () => {
    const defaultProd = products[0];
    const newItem: OCRParsedItem = {
      product_name: defaultProd?.name || 'New Product Item',
      matched_product_id: defaultProd?.id || 1,
      quantity: 10,
      cost_price: defaultProd?.cost_price || 50,
      selling_price: defaultProd?.price || 60,
      tax_percent: 5.0,
      total_amount: 500,
      batch_number: `BCH-${Date.now()}`,
      expiry_date: new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0],
      confidence: 1.0
    };
    setItems([...items, newItem]);
  };

  const handleRemoveRow = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleConfirmPurchase = async () => {
    if (!supplierId) {
      setErrorMessage('Please select a valid supplier.');
      return;
    }
    if (items.length === 0) {
      setErrorMessage('Invoice must have at least one line item.');
      return;
    }

    setConfirming(true);
    setErrorMessage('');
    try {
      const payload = {
        document_id: scanResult?.document_id,
        supplier_id: Number(supplierId),
        branch_id: Number(branchId) || 1,
        invoice_number: invoiceNumber,
        purchase_date: invoiceDate,
        notes,
        items
      };

      const res = await ocrService.confirmPurchase(payload);
      setConfirmationSuccess(`Purchase order ${res.purchase_number} generated successfully! Inventory batches created.`);
      setScanResult(null);
      setFile(null);
      await fetchInitialData();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.detail || 'Failed to confirm purchase order.');
    } finally {
      setConfirming(false);
    }
  };

  const subtotal = items.reduce((acc, curr) => acc + (curr.total_amount || 0), 0);
  const taxTotal = Number((subtotal * 0.05).toFixed(2));
  const grandTotal = Number((subtotal + taxTotal).toFixed(2));

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-violet-500/10 text-violet-400 rounded-xl border border-violet-500/20">
              <Scan className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Supplier Invoice OCR Scanner</h1>
              <p className="text-sm text-slate-400">Scan wholesale paper bills, extract line items, review, and auto-generate stock batches</p>
            </div>
          </div>
        </div>
        <button
          onClick={fetchInitialData}
          className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition"
          title="Refresh"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      {confirmationSuccess && (
        <div className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between text-emerald-400 text-sm">
          <div className="flex items-center gap-3 font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            {confirmationSuccess}
          </div>
          <button onClick={() => setConfirmationSuccess(null)} className="p-1 hover:bg-emerald-500/20 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center justify-between text-rose-400 text-sm">
          <div className="flex items-center gap-3 font-semibold">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            {errorMessage}
          </div>
          <button onClick={() => setErrorMessage('')} className="p-1 hover:bg-rose-500/20 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Upload Zone & Scan trigger */}
      {!scanResult && (
        <div className="mb-8">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleFileDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-10 text-center cursor-pointer transition-all duration-200 ${
              file
                ? 'border-violet-500 bg-violet-500/5'
                : 'border-slate-700 bg-slate-800/40 hover:border-slate-600 hover:bg-slate-800/60'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => e.target.files && handleFileSelected(e.target.files[0])}
              className="hidden"
            />
            
            <div className="flex flex-col items-center justify-center space-y-3">
              <div className="p-4 bg-violet-500/10 text-violet-400 rounded-2xl border border-violet-500/20">
                <UploadCloud className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-bold text-base text-white">
                  {file ? file.name : 'Upload Supplier Invoice / Bill'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Drag & drop paper bill image (JPG, PNG) or PDF document here, or click to browse
                </p>
              </div>
              {file && (
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-800 text-slate-300 rounded-lg text-xs font-mono">
                  {(file.size / 1024).toFixed(1)} KB • Ready to extract
                </div>
              )}
            </div>
          </div>

          {file && (
            <div className="flex justify-center mt-4">
              <button
                onClick={handleStartScan}
                disabled={scanning}
                className="flex items-center gap-2.5 px-6 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-2xl shadow-xl shadow-violet-600/25 transition disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {scanning ? 'Scanning Document with AI...' : 'Start OCR Extraction'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Review & Edit Workspace (Non-destructive confirmation) */}
      {scanResult && (
        <div className="bg-slate-800/60 border border-slate-700 rounded-3xl p-6 mb-8 space-y-6 shadow-2xl animate-in fade-in duration-200">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-700 gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white">Review & Confirm Invoice</h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-violet-500/10 text-violet-400 border border-violet-500/20">
                  {(scanResult.overall_confidence * 100).toFixed(0)}% Confidence
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Verify parsed details below before generating actual purchase order and stock batches.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setScanResult(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl transition"
              >
                Discard & Upload Another
              </button>
              <button
                onClick={handleConfirmPurchase}
                disabled={confirming}
                className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-600/20 transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {confirming ? 'Creating PO...' : 'Confirm & Generate Batches'}
              </button>
            </div>
          </div>

          {/* Form Header Info */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-4 bg-slate-900/60 border border-slate-800 rounded-2xl text-xs">
            <div>
              <label className="block text-slate-400 font-medium mb-1">Matched Supplier *</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-semibold"
              >
                {suppliers.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Invoice Number *</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Invoice Date</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Receiving Branch *</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-semibold"
              >
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Editable Line Items Table */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm text-slate-200">Extracted Line Items ({items.length})</h3>
              <button
                type="button"
                onClick={handleAddRow}
                className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item Row
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-700/80">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-slate-400 border-b border-slate-700">
                  <tr>
                    <th className="p-3">Product Match</th>
                    <th className="p-3">Quantity</th>
                    <th className="p-3">Cost Price (₹)</th>
                    <th className="p-3">Batch Number</th>
                    <th className="p-3">Expiry Date</th>
                    <th className="p-3">Total (₹)</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 bg-slate-900/30">
                  {items.map((item, idx) => {
                    const isLowConfidence = item.confidence < 0.85;
                    return (
                      <tr key={idx} className={isLowConfidence ? 'bg-amber-500/5' : ''}>
                        <td className="p-3">
                          <select
                            value={item.matched_product_id || ''}
                            onChange={(e) => handleItemChange(idx, 'matched_product_id', Number(e.target.value))}
                            className="w-48 px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-medium text-xs"
                          >
                            {products.map(p => (
                              <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(idx, 'quantity', Number(e.target.value))}
                            className="w-20 px-2 py-1 bg-slate-800 border border-slate-700 rounded-lg text-white font-bold text-center"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            step="0.01"
                            value={item.cost_price}
                            onChange={(e) => handleItemChange(idx, 'cost_price', Number(e.target.value))}
                            className="w-24 px-2 py-1 bg-slate-800 border border-slate-700 rounded-lg text-white font-semibold"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="text"
                            value={item.batch_number || ''}
                            onChange={(e) => handleItemChange(idx, 'batch_number', e.target.value)}
                            className="w-32 px-2 py-1 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono text-[11px]"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="date"
                            value={item.expiry_date || ''}
                            onChange={(e) => handleItemChange(idx, 'expiry_date', e.target.value)}
                            className="w-32 px-2 py-1 bg-slate-800 border border-slate-700 rounded-lg text-white text-[11px]"
                          />
                        </td>
                        <td className="p-3 font-bold text-emerald-400">
                          ₹{item.total_amount.toFixed(2)}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(idx)}
                            className="p-1 hover:bg-slate-800 text-slate-400 hover:text-rose-400 rounded transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Financial Summary */}
            <div className="flex justify-end mt-4">
              <div className="w-64 p-4 bg-slate-900/60 border border-slate-800 rounded-2xl text-xs space-y-2">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal:</span>
                  <span className="font-semibold text-slate-200">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Estimated Tax (5%):</span>
                  <span className="font-semibold text-slate-200">₹{taxTotal.toFixed(2)}</span>
                </div>
                <div className="pt-2 border-t border-slate-800 flex justify-between font-bold text-sm">
                  <span className="text-white">Grand Total:</span>
                  <span className="text-emerald-400">₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* Scanned Invoices History */}
      <div>
        <h3 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-violet-400" />
          Scanned Documents History
        </h3>

        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400 border-b border-slate-700 font-medium">
                <tr>
                  <th className="p-4">Document File</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">OCR Confidence</th>
                  <th className="p-4">Purchase ID</th>
                  <th className="p-4">Date Scanned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {loadingHistory ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400">Loading history...</td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400">No scanned invoice documents found.</td>
                  </tr>
                ) : (
                  history.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-800/60 transition">
                      <td className="p-4 font-mono font-medium text-white flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-violet-400" />
                        {doc.filename}
                      </td>
                      <td className="p-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          doc.status === 'Confirmed'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          {doc.status}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-slate-200">
                        {(doc.confidence_score * 100).toFixed(0)}%
                      </td>
                      <td className="p-4 text-slate-400">
                        {doc.purchase_id ? `PO #${doc.purchase_id}` : '—'}
                      </td>
                      <td className="p-4 text-slate-400">
                        {new Date(doc.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

    </div>
  );
};

export default InvoiceScanner;
