import React, { useState, useEffect } from 'react';
import { 
  Package, Plus, Edit2, Trash2, ToggleLeft, ToggleRight, 
  Upload, X, Save, Search, Printer, Barcode, QrCode, Image as ImageIcon
} from 'lucide-react';
import { Product, Category } from '../../types';
import { productService, categoryService, getImageUrl } from '../../services/api';
import { SafeImage } from '../../components/common/SafeImage';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const ProductManagement: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Search/Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  
  // Image Upload State
  const [uploadProductId, setUploadProductId] = useState<number | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [nameTa, setNameTa] = useState('');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [price, setPrice] = useState<number>(0);
  const [costPrice, setCostPrice] = useState<number>(0);
  const [discountPrice, setDiscountPrice] = useState<number | ''>('');
  const [stockQuantity, setStockQuantity] = useState<number>(0);
  const [unit, setUnit] = useState<string>('piece');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  
  // New Fields
  const [mfgDate, setMfgDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [minimumStock, setMinimumStock] = useState(10);
  const [barcode, setBarcode] = useState('');
  const [qrCode, setQrCode] = useState('');

  // Modal Image Selection State
  const [modalFile, setModalFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();

  const loadData = async () => {
    try {
      const [cats, prods] = await Promise.all([
        categoryService.list(true), // All categories
        productService.list({ all_status: true }) // All products (including inactive)
      ]);
      setCategories(cats);
      setProducts(prods);
    } catch (err) {
      console.error('Failed to load store data:', err);
      showToast('Failed to retrieve inventory data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter products based on search term and category selector
  const filteredProducts = products.filter(prod => {
    const matchesSearch = prod.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      (prod.description && prod.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (prod.barcode && prod.barcode.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (prod.qr_code && prod.qr_code.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesCategory = categoryFilter === 'all' || prod.category_id.toString() === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  // Pagination math
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Reset pagination if filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, categoryFilter]);

  const openAddModal = () => {
    setEditingProduct(null);
    setName('');
    setNameTa('');
    setBrand('');
    setDescription('');
    setCategoryId(categories.length > 0 ? categories[0].id : '');
    setPrice(0);
    setCostPrice(0);
    setDiscountPrice('');
    setStockQuantity(0);
    setUnit('piece');
    setStatus('active');
    setMfgDate('');
    setExpiryDate('');
    setMinimumStock(10);
    setBarcode('');
    setQrCode('');
    setModalFile(null);
    setPreviewUrl(null);
    setImageRemoved(false);
    setModalOpen(true);
  };

  const openEditModal = (prod: Product) => {
    setEditingProduct(prod);
    setName(prod.name);
    setNameTa(prod.name_ta || '');
    setBrand(prod.brand || '');
    setDescription(prod.description || '');
    setCategoryId(prod.category_id);
    setPrice(prod.price);
    setCostPrice(prod.cost_price || 0);
    setDiscountPrice(prod.discount_price !== null && prod.discount_price !== undefined ? prod.discount_price : '');
    setStockQuantity(prod.stock_quantity);
    setUnit(prod.unit);
    setStatus(prod.status);
    setMfgDate(prod.manufacturing_date || '');
    setExpiryDate(prod.expiry_date || '');
    setMinimumStock(prod.minimum_stock ?? 10);
    setBarcode(prod.barcode || '');
    setQrCode(prod.qr_code || '');
    setModalFile(null);
    setPreviewUrl(prod.image_url ? getImageUrl(prod.image_url) : null);
    setImageRemoved(false);
    setModalOpen(true);
  };

  const handleGenerateCode = (type: 'barcode' | 'qr') => {
    const randomCode = `${type === 'barcode' ? 'BAR' : 'QR'}-${Math.floor(100000000 + Math.random() * 900000000)}`;
    if (type === 'barcode') {
      setBarcode(randomCode);
    } else {
      setQrCode(randomCode);
    }
    showToast(`Unique ${type} code generated!`, 'success');
  };

  const handlePrintLabel = (prod: Product, type: 'barcode' | 'qr') => {
    const val = type === 'barcode' ? prod.barcode : prod.qr_code;
    if (!val) {
      showToast(`No ${type} code available for printing.`, 'error');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast('Popup blocker blocked the print window.', 'error');
      return;
    }

    const storeName = 'Nellai Sri Sakthi Store';
    const priceText = prod.discount_price !== null && prod.discount_price !== undefined ? `₹${prod.discount_price}` : `₹${prod.price}`;

    printWindow.document.write(`
      <html>
        <head>
          <title>Print Label - ${prod.name}</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              margin: 0;
              padding: 20px;
              display: flex;
              justify-content: center;
              align-items: center;
              height: 100vh;
              background-color: #fff;
            }
            .label-card {
              border: 2px solid #000;
              border-radius: 8px;
              padding: 15px 25px;
              text-align: center;
              width: 240px;
              box-shadow: 0 4px 6px rgba(0,0,0,0.05);
            }
            .store-name {
              font-size: 11px;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: 1px;
              color: #333;
              margin-bottom: 5px;
            }
            .prod-name {
              font-size: 15px;
              font-weight: bold;
              margin: 5px 0;
              color: #000;
            }
            .price {
              font-size: 16px;
              font-weight: 900;
              color: #10b981;
              margin-bottom: 10px;
            }
            .code-container {
               background: #f8fafc;
               border: 1px dashed #cbd5e1;
               padding: 10px;
               border-radius: 6px;
               font-family: monospace;
               font-size: 13px;
               font-weight: bold;
               letter-spacing: 2px;
               color: #0f172a;
               margin-top: 8px;
            }
            .code-type {
              font-size: 9px;
              color: #64748b;
              font-weight: bold;
              margin-top: 4px;
              text-transform: uppercase;
            }
            @media print {
              body { padding: 0; }
              .label-card { border: none; box-shadow: none; }
            }
          </style>
        </head>
        <body>
          <div class="label-card">
            <div class="store-name">${storeName}</div>
            <div class="prod-name">${prod.name}</div>
            <div class="price">${priceText} (${prod.unit})</div>
            <div class="code-container">${val}</div>
            <div class="code-type">${type === 'barcode' ? 'Barcode Label' : 'QR Code Label'}</div>
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleModalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setModalFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setImageRemoved(false);
    }
  };

  const handleModalRemoveImage = () => {
    setModalFile(null);
    setPreviewUrl(null);
    setImageRemoved(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || categoryId === '') {
      showToast('Name and Category are required.', 'error');
      return;
    }

    // Expiry date validation: must not be earlier than manufacturing date
    if (mfgDate && expiryDate && expiryDate < mfgDate) {
      showToast('Expiry Date cannot be earlier than Manufacturing Date.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        name,
        name_ta: nameTa || undefined,
        brand: brand || undefined,
        description: description || undefined,
        category_id: categoryId,
        price,
        cost_price: costPrice,
        discount_price: discountPrice === '' ? undefined : discountPrice,
        stock_quantity: stockQuantity,
        unit,
        status,
        manufacturing_date: mfgDate || undefined,
        expiry_date: expiryDate || undefined,
        minimum_stock: minimumStock,
        barcode: barcode || undefined,
        qr_code: qrCode || undefined
      };

      let savedProd: Product;
      if (editingProduct) {
        if (imageRemoved) {
          payload.image_url = null;
        }
        savedProd = await productService.update(editingProduct.id, payload);
        
        if (modalFile) {
          savedProd = await productService.uploadImage(editingProduct.id, modalFile);
        }
        showToast('Product updated successfully!', 'success');
      } else {
        savedProd = await productService.create(payload);
        
        if (modalFile) {
          savedProd = await productService.uploadImage(savedProd.id, modalFile);
        }
        showToast('Product created successfully!', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.detail || 'Failed to save product details.';
      showToast(errMsg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusToggle = async (prod: Product) => {
    const nextStatus = prod.status === 'active' ? 'inactive' : 'active';
    try {
      await productService.update(prod.id, { status: nextStatus });
      showToast(`Product is now ${nextStatus === 'active' ? 'Enabled' : 'Disabled'}.`, 'info');
      loadData();
    } catch (err) {
      console.error(err);
      showToast('Failed to toggle product status.', 'error');
    }
  };

  const handleDeleteProduct = async (id: number, name: string) => {
    if (!window.confirm(`Are you sure you want to delete product "${name}"?`)) {
      return;
    }
    try {
      await productService.delete(id);
      showToast(`Product "${name}" deleted.`, 'info');
      loadData();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete product.', 'error');
    }
  };

  const handleImageUploadClick = (prodId: number) => {
    setUploadProductId(prodId);
    setUploadFile(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
    }
  };

  const handleImageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadProductId || !uploadFile) return;

    setSubmitting(true);
    try {
      await productService.uploadImage(uploadProductId, uploadFile);
      showToast('Product image uploaded successfully!', 'success');
      setUploadProductId(null);
      setUploadFile(null);
      loadData();
    } catch (err) {
      console.error('Image upload failed:', err);
      showToast('Failed to upload image.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading message="Loading product inventory grid..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header and Add button */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
            <Package className="w-6 h-6 text-emerald-600" />
            Product Management
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Browse, search, edit details, track stocks, print labels, and update product images dynamically
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm shadow-md shadow-emerald-600/10 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Search and Category Filters Row */}
      <div className="bg-white border border-gray-100 p-4 rounded-3xl shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        {/* Search Input */}
        <div className="relative w-full md:max-w-sm flex">
          <input
            type="text"
            placeholder="Search products by name or barcode..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl py-2 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap">Filter Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full md:w-48 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
          >
            <option value="all">All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id.toString()}>{cat.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[1000px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Image</th>
                <th className="px-6 py-4">Product details</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4 text-center">Cost Price</th>
                <th className="px-6 py-4 text-center">Selling Price</th>
                <th className="px-6 py-4 text-center">Stock Details</th>
                <th className="px-6 py-4 text-center">Identifiers & Labels</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginatedProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-gray-400">
                    No products matching search criteria.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((prod) => {
                  const hasDiscount = prod.discount_price !== null && prod.discount_price !== undefined;
                  const threshold = prod.minimum_stock ?? 10;
                  const isLowStock = prod.stock_quantity < threshold && prod.stock_quantity > 0;
                  const isOutOfStock = prod.stock_quantity <= 0;
                  
                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/50">
                      {/* Product Image Thumbnail */}
                      <td className="px-6 py-4">
                        <div className="w-14 h-14 bg-gray-50 border border-gray-100 rounded-2xl overflow-hidden flex items-center justify-center p-1">
                          <SafeImage
                            type="product"
                            contextName={prod.name}
                            categoryContextName={prod.category?.name}
                            src={prod.image_url}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      </td>

                      {/* Name, MFG/EXP dates */}
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <span className="font-extrabold text-slate-800 text-sm">{prod.name}</span>
                          <p className="text-[10px] text-gray-400 truncate max-w-[200px]">{prod.description}</p>
                          {(prod.manufacturing_date || prod.expiry_date) && (
                            <div className="flex gap-2 text-[9px] font-bold mt-1 text-slate-400">
                              {prod.manufacturing_date && <span>MFG: {prod.manufacturing_date}</span>}
                              {prod.expiry_date && <span className="text-amber-600">EXP: {prod.expiry_date}</span>}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4">
                        <span className="inline-block text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md uppercase tracking-wide">
                          {prod.category?.name}
                        </span>
                      </td>

                      {/* Cost Price */}
                      <td className="px-6 py-4 text-center">
                        <span className="font-bold text-slate-500 text-sm">
                          ₹{prod.cost_price?.toFixed(2) || '0.00'}
                        </span>
                        <span className="text-[10px] text-gray-400 block mt-0.5 font-medium">per {prod.unit}</span>
                      </td>

                      {/* Selling Price */}
                      <td className="px-6 py-4 text-center">
                        <div className="flex flex-col items-center justify-center">
                          {hasDiscount ? (
                            <>
                              <span className="font-extrabold text-emerald-700 text-sm">
                                ₹{prod.discount_price}
                              </span>
                              <span className="text-[10px] text-gray-400 line-through">
                                ₹{prod.price}
                              </span>
                            </>
                          ) : (
                            <span className="font-bold text-gray-700 text-sm">
                              ₹{prod.price}
                            </span>
                          )}
                          <span className="text-[10px] text-gray-400 mt-0.5 font-medium">per {prod.unit}</span>
                        </div>
                      </td>

                      {/* Stock Details */}
                      <td className="px-6 py-4 text-center">
                        <div className="flex flex-col items-center justify-center">
                          <span className={`inline-block font-extrabold px-2.5 py-1 rounded-lg text-xs ${
                            isOutOfStock 
                              ? 'bg-rose-50 text-rose-700 border border-rose-100' 
                              : isLowStock 
                              ? 'bg-amber-50 text-amber-700 border border-amber-100' 
                              : 'bg-slate-100 text-slate-700'
                          }`}>
                            {prod.stock_quantity}
                          </span>
                          <span className="text-[9px] text-gray-400 font-bold mt-1">Min Threshold: {threshold}</span>
                        </div>
                      </td>

                      {/* Identifiers & print options */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1 items-start justify-center">
                          {prod.barcode ? (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-150">
                              <Barcode className="w-3.5 h-3.5 text-slate-400" />
                              <span>{prod.barcode}</span>
                              <button
                                onClick={() => handlePrintLabel(prod, 'barcode')}
                                className="text-emerald-600 hover:text-emerald-800 p-0.5 ml-1 transition-colors cursor-pointer"
                                title="Print Barcode Label"
                              >
                                <Printer className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[9px] text-gray-400 font-semibold italic">No barcode</span>
                          )}

                          {prod.qr_code ? (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-150">
                              <QrCode className="w-3.5 h-3.5 text-slate-400" />
                              <span>{prod.qr_code}</span>
                              <button
                                onClick={() => handlePrintLabel(prod, 'qr')}
                                className="text-emerald-600 hover:text-emerald-800 p-0.5 ml-1 transition-colors cursor-pointer"
                                title="Print QR Label"
                              >
                                <Printer className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[9px] text-gray-400 font-semibold italic">No QR code</span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 text-center">
                        <button 
                          onClick={() => handleStatusToggle(prod)}
                          className={`inline-flex items-center gap-1 font-bold text-xs px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                            prod.status === 'active' 
                              ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100' 
                              : 'text-gray-400 bg-gray-100 hover:bg-gray-200'
                          }`}
                        >
                          {prod.status === 'active' ? (
                            <>
                              <ToggleRight className="w-4 h-4 text-emerald-500" />
                              Active
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="w-4 h-4 text-gray-400" />
                              Inactive
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleImageUploadClick(prod.id)}
                            className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Upload Image"
                          >
                            <Upload className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditModal(prod)}
                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Details"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(prod.id, prod.name)}
                            className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="bg-slate-50 px-6 py-4 border-t border-gray-100 flex justify-between items-center text-xs font-bold text-gray-500">
            <span>
              Page {currentPage} of {totalPages} (Showing {paginatedProducts.length} of {filteredProducts.length} items)
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40 transition-colors"
              >
                Previous
              </button>
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}

      </div>

      {/* MODAL FORM: ADD / EDIT PRODUCT */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-gray-100/50 overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-gray-800 text-lg">
                {editingProduct ? 'Edit Product Details' : 'Add New Product'}
              </h3>
              <button 
                onClick={() => setModalOpen(false)}
                className="p-1.5 hover:bg-gray-100 rounded-xl text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm font-medium text-gray-600">
              
              {/* Product name */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Product Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Organic Tomatoes"
                  className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                />
              </div>

              {/* Tamil Name & Brand */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Tamil Name (தமிழ் பெயர்)</label>
                  <input
                    type="text"
                    value={nameTa}
                    onChange={(e) => setNameTa(e.target.value)}
                    placeholder="எ.கா: தக்காளி பழம்"
                    className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Brand</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Sakthi, Aavin, Tata"
                    className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Category Selection from DB */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Category</label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(parseInt(e.target.value) || '')}
                    className="mt-1.5 block w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                  >
                    <option value="" disabled>Select Category</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                {/* Unit */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Measurement Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1.5 block w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                  >
                    <option value="kg">kg (Kilogram)</option>
                    <option value="gram">gram</option>
                    <option value="litre">litre</option>
                    <option value="packet">packet</option>
                    <option value="piece">piece</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe unit packaging, freshness, usage details..."
                  className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all resize-none text-gray-750"
                />
              </div>

              {/* Product Image Upload */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">Product Image</label>
                
                {/* Image Preview & Upload Input */}
                <div className="flex items-center gap-4 p-3 bg-gray-50 border border-gray-200 rounded-2xl">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-white border border-gray-150 flex-shrink-0 flex items-center justify-center relative">
                    {previewUrl ? (
                      <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-gray-300" />
                    )}
                  </div>
                  <div className="flex-grow space-y-1">
                    <input
                      type="file"
                      id="product-image-file"
                      accept="image/*"
                      onChange={handleModalFileChange}
                      className="hidden"
                    />
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="product-image-file"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1 w-max"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {previewUrl ? 'Replace' : 'Upload'}
                      </label>
                      {previewUrl && (
                        <button
                          type="button"
                          onClick={handleModalRemoveImage}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[10px] text-gray-400 font-medium">PNG, JPG, JPEG up to 5MB</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-4">
                {/* Cost Price */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Cost Price (₹)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={costPrice}
                    onChange={(e) => setCostPrice(parseFloat(e.target.value) || 0)}
                    className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                  />
                </div>

                {/* Regular Price */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Regular Price (₹)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                    className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                  />
                </div>

                {/* Discount Price */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Discount Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    placeholder="None"
                    className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                  />
                </div>

                {/* Stock Quantity */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Stock Qty</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(parseInt(e.target.value) || 0)}
                    className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                  />
                </div>
              </div>

              {/* Threshold & Expiry Management Details */}
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-4">
                <h4 className="font-extrabold text-xs text-gray-750 uppercase tracking-wider border-b border-gray-200/50 pb-1">Thresholds & Expiry Management</h4>
                
                <div className="grid grid-cols-2 gap-4">
                  {/* Manufacturing Date */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Manufacturing Date</label>
                    <input
                      type="date"
                      value={mfgDate}
                      onChange={(e) => setMfgDate(e.target.value)}
                      className="mt-1.5 block w-full px-2.5 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                    />
                  </div>

                  {/* Expiry Date */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Expiry Date</label>
                    <input
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="mt-1.5 block w-full px-2.5 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                    />
                  </div>
                </div>

                {/* Min stock warning */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Min Stock Threshold (Low Stock Alert Level)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={minimumStock}
                    onChange={(e) => setMinimumStock(parseInt(e.target.value) || 0)}
                    className="mt-1.5 block w-full px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                  />
                </div>
              </div>

              {/* Barcode & QR code details */}
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-3.5">
                <h4 className="font-extrabold text-xs text-gray-750 uppercase tracking-wider border-b border-gray-200/50 pb-1">Identifiers & Label Printing</h4>
                
                {/* Barcode input & gen */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Barcode Identifier</label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="e.g. BAR-123456"
                      className="block w-full px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => handleGenerateCode('barcode')}
                      className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold px-3 py-2 rounded-xl text-[10px] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Generate Bar
                    </button>
                  </div>
                </div>

                {/* QR code input & gen */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">QR Code Identifier</label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      value={qrCode}
                      onChange={(e) => setQrCode(e.target.value)}
                      placeholder="e.g. QR-123456"
                      className="block w-full px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => handleGenerateCode('qr')}
                      className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold px-3 py-2 rounded-xl text-[10px] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Generate QR
                    </button>
                  </div>
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Store Availability</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                  className="mt-1.5 block w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                >
                  <option value="active">Active (Show on Customer pages)</option>
                  <option value="inactive">Inactive (Hide from Customer pages)</option>
                </select>
              </div>

              {/* Form Actions */}
              <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl text-xs shadow-md shadow-emerald-600/10 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* IMAGE UPLOAD OVERLAY */}
      {uploadProductId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl border border-gray-100/50 overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-gray-800 text-base">
                Upload Product Image
              </h3>
              <button 
                onClick={() => setUploadProductId(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleImageSubmit} className="p-6 space-y-4">
              <div className="border-2 border-dashed border-gray-200 hover:border-emerald-500/50 rounded-2xl p-6 text-center transition-all bg-gray-50 cursor-pointer relative">
                <input
                  type="file"
                  required
                  accept="image/*"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="space-y-2 text-gray-400 text-xs font-semibold">
                  <Upload className="w-8 h-8 mx-auto text-gray-300" />
                  <p className="text-gray-600">
                    {uploadFile ? uploadFile.name : 'Select or drop an image file'}
                  </p>
                  <p className="text-[10px] text-gray-400 font-medium">PNG, JPG, JPEG up to 5MB</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setUploadProductId(null)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !uploadFile}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl shadow-md disabled:bg-gray-250 disabled:text-gray-400 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  {submitting ? 'Uploading...' : 'Upload Image'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default ProductManagement;
