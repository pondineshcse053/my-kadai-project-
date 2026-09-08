import React, { useState, useEffect } from 'react';
import { 
  FolderTree, Plus, Edit2, Trash2, ToggleLeft, ToggleRight, 
  Upload, X, Save, Image as ImageIcon 
} from 'lucide-react';
import { Category } from '../../types';
import { categoryService, getImageUrl } from '../../services/api';
import { SafeImage } from '../../components/common/SafeImage';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const CategoryManagement: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  
  // Image Upload State
  const [uploadCategoryId, setUploadCategoryId] = useState<number | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Modal Image Selection State
  const [modalFile, setModalFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const { showToast } = useToast();

  const loadCategories = async () => {
    try {
      const cats = await categoryService.list(true); // Get all categories, active and inactive
      setCategories(cats);
    } catch (err) {
      console.error('Failed to load categories:', err);
      showToast('Failed to retrieve categories.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openAddModal = () => {
    setEditingCategory(null);
    setName('');
    setDescription('');
    setDisplayOrder(categories.length + 1);
    setIsActive(true);
    setModalFile(null);
    setPreviewUrl(null);
    setImageRemoved(false);
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCategory(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setDisplayOrder(cat.display_order);
    setIsActive(cat.is_active);
    setModalFile(null);
    setPreviewUrl(cat.image_url ? getImageUrl(cat.image_url) : null);
    setImageRemoved(false);
    setModalOpen(true);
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
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      let savedCat: Category;
      const payload: any = {
        name,
        description,
        display_order: displayOrder,
        is_active: isActive
      };
      
      if (editingCategory) {
        if (imageRemoved) {
          payload.image_url = null;
        }
        savedCat = await categoryService.update(editingCategory.id, payload);
        
        if (modalFile) {
          savedCat = await categoryService.uploadImage(editingCategory.id, modalFile);
        }
        showToast('Category updated successfully!', 'success');
      } else {
        savedCat = await categoryService.create(payload);
        
        if (modalFile) {
          savedCat = await categoryService.uploadImage(savedCat.id, modalFile);
        }
        showToast('Category created successfully!', 'success');
      }
      setModalOpen(false);
      loadCategories();
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.detail || 'Failed to save category. Check for duplicate names.';
      showToast(errMsg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusToggle = async (cat: Category) => {
    try {
      await categoryService.update(cat.id, { is_active: !cat.is_active });
      showToast(`Category is now ${!cat.is_active ? 'Enabled' : 'Disabled'}.`, 'info');
      loadCategories();
    } catch (err) {
      console.error('Failed to toggle status:', err);
      showToast('Failed to update category status.', 'error');
    }
  };

  const handleDeleteCategory = async (id: number, name: string) => {
    if (!window.confirm(`Are you sure you want to delete Category "${name}"? This will delete all products under it!`)) {
      return;
    }
    try {
      await categoryService.delete(id);
      showToast(`Category "${name}" deleted.`, 'info');
      loadCategories();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete category.', 'error');
    }
  };

  const handleImageUploadClick = (catId: number) => {
    setUploadCategoryId(catId);
    setUploadFile(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
    }
  };

  const handleImageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadCategoryId || !uploadFile) return;

    setSubmitting(true);
    try {
      await categoryService.uploadImage(uploadCategoryId, uploadFile);
      showToast('Category image uploaded successfully!', 'success');
      setUploadCategoryId(null);
      setUploadFile(null);
      loadCategories();
    } catch (err) {
      console.error('Failed to upload image:', err);
      showToast('Failed to upload category image.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading message="Loading dynamic categories table..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex justify-between items-center bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
            <FolderTree className="w-6 h-6 text-emerald-600" />
            Category Management
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Manually create store categories, adjust sequence display order, and upload images dynamically
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm shadow-md shadow-emerald-600/10 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      {/* Main Categories Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[700px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Image</th>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4 text-center">Display Order</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-slate-55/30">
                  
                  {/* Category Image thumbnail */}
                  <td className="px-6 py-4 flex-shrink-0">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-50 border border-gray-100 flex items-center justify-center relative group">
                      <SafeImage
                        type="category"
                        contextName={cat.name}
                        src={cat.image_url}
                        className="w-full h-full object-cover"
                      />
                      
                      {/* Quick upload overlay */}
                      <button
                        onClick={() => handleImageUploadClick(cat.id)}
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                        title="Upload Image"
                      >
                        <Upload className="w-4 h-4" />
                      </button>
                    </div>
                  </td>

                  {/* Name */}
                  <td className="px-6 py-4">
                    <span className="font-bold text-gray-800 text-sm leading-tight block">
                      {cat.name}
                    </span>
                  </td>

                  {/* Description */}
                  <td className="px-6 py-4 max-w-[200px] truncate text-xs text-gray-400">
                    {cat.description || 'No description'}
                  </td>

                  {/* Display Order */}
                  <td className="px-6 py-4 text-center">
                    <span className="bg-slate-100 text-slate-700 font-extrabold px-2.5 py-1 rounded-lg text-xs">
                      {cat.display_order}
                    </span>
                  </td>

                  {/* Enable / Disable toggle */}
                  <td className="px-6 py-4 text-center">
                    <button 
                      onClick={() => handleStatusToggle(cat)}
                      className={`inline-flex items-center gap-1 font-bold text-xs px-2.5 py-1 rounded-xl transition-all ${
                        cat.is_active 
                          ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100' 
                          : 'text-gray-400 bg-gray-100 hover:bg-gray-200'
                      }`}
                    >
                      {cat.is_active ? (
                        <>
                          <ToggleRight className="w-4 h-4 text-emerald-500" />
                          Enabled
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="w-4 h-4 text-gray-400" />
                          Disabled
                        </>
                      )}
                    </button>
                  </td>

                  {/* Action buttons */}
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => handleImageUploadClick(cat.id)}
                        className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                        title="Upload Image"
                      >
                        <Upload className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEditModal(cat)}
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit Details"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteCategory(cat.id, cat.name)}
                        className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Delete Category"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>

                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL FORM: ADD / EDIT CATEGORY */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100/50 overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-gray-800 text-lg">
                {editingCategory ? 'Edit Category' : 'Create Category'}
              </h3>
              <button 
                onClick={() => setModalOpen(false)}
                className="p-1.5 hover:bg-gray-150 rounded-xl text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm font-medium text-gray-600">
              {/* Category Name */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Category Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dairy Products"
                  className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Milk, eggs, ghee, cheese..."
                  className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all resize-none"
                />
              </div>

              {/* Category Image Upload */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">Category Image</label>
                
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
                      id="category-image-file"
                      accept="image/*"
                      onChange={handleModalFileChange}
                      className="hidden"
                    />
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="category-image-file"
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

              {/* Display Order */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Display Sequence Order</label>
                <input
                  type="number"
                  required
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(parseInt(e.target.value) || 0)}
                  className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                />
              </div>

              {/* Is Active Status checkbox */}
              <div className="flex items-center gap-3 pt-2">
                <input
                  id="isActive"
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4.5 h-4.5 accent-emerald-600 rounded cursor-pointer"
                />
                <label htmlFor="isActive" className="text-sm font-semibold text-gray-700 cursor-pointer">
                  Enable Category (Make visible on customer storefront)
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl text-xs shadow-md shadow-emerald-600/10 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* IMAGE UPLOAD OVERLAY */}
      {uploadCategoryId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl border border-gray-100/50 overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-gray-800 text-base">
                Upload Category Image
              </h3>
              <button 
                onClick={() => setUploadCategoryId(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1"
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
                  onClick={() => setUploadCategoryId(null)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !uploadFile}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl shadow-md disabled:bg-gray-250 disabled:text-gray-400 disabled:cursor-not-allowed transition-all"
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
export default CategoryManagement;
