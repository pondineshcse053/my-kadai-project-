import React, { useEffect, useState, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { X, ShoppingCart, RefreshCw, Camera, AlertCircle } from 'lucide-react';
import { Product } from '../../types';
import { productService } from '../../services/api';
import { SafeImage } from '../common/SafeImage';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../components/common/Toast';
import { useLanguage } from '../../context/LanguageContext';

interface ScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ScannerModal: React.FC<ScannerModalProps> = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  
  const [scannedProduct, setScannedProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);

  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    if (isOpen && !scannedProduct) {
      setErrorMsg(null);
      
      // Give a tiny timeout for DOM rendering before initializing
      const timer = setTimeout(() => {
        try {
          const qrScanner = new Html5QrcodeScanner(
            'qr-reader-container',
            { 
              fps: 10, 
              qrbox: (width, height) => {
                const size = Math.min(width, height) * 0.7;
                return { width: size, height: size };
              },
              aspectRatio: 1.0
            },
            /* verbose= */ false
          );
          
          scannerRef.current = qrScanner;

          qrScanner.render(
            async (decodedText) => {
              // Successfully decoded code
              console.log('Scanned code:', decodedText);
              qrScanner.clear();
              setLoading(true);
              setErrorMsg(null);
              
              try {
                const product = await productService.scan(decodedText);
                setScannedProduct(product);
              } catch (err: any) {
                console.error('Scan search failed:', err);
                setErrorMsg('No product found with this barcode or QR code.');
              } finally {
                setLoading(false);
              }
            },
            () => {
              // Scan failure is usually just frame-by-frame lookup warnings
            }
          );
        } catch (err) {
          console.error('Scanner init error:', err);
          setErrorMsg('Failed to initialize camera scanner. Please grant camera permissions.');
        }
      }, 300);

      return () => {
        clearTimeout(timer);
        if (scannerRef.current) {
          scannerRef.current.clear().catch(console.error);
          scannerRef.current = null;
        }
      };
    }
  }, [isOpen, scannedProduct]);

  if (!isOpen) return null;

  const handleScanAgain = () => {
    setScannedProduct(null);
    setErrorMsg(null);
  };

  const handleAddToCart = async () => {
    if (!scannedProduct) return;
    
    // Check validation rules
    if (scannedProduct.stock_quantity <= 0) {
      showToast('This product is currently out of stock.', 'error');
      return;
    }

    setAddingToCart(true);
    try {
      await addToCart(scannedProduct, 1);
      showToast(`${scannedProduct.name} added to cart!`, 'success');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Failed to add product to cart.', 'error');
    } finally {
      setAddingToCart(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
      {/* Overlay Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      ></div>

      {/* Modal Card */}
      <div className="relative bg-white rounded-3xl overflow-hidden shadow-2xl max-w-md w-full p-6 space-y-6 transform transition-all z-10 border border-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-600" />
            <h3 className="text-lg font-bold text-gray-800 tracking-tight">
              {t('scan_product')}
            </h3>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto min-h-[300px] flex flex-col justify-center items-center">
          {loading && (
            <div className="flex flex-col items-center justify-center space-y-3 py-12">
              <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-sm font-semibold text-gray-500">Searching store database...</p>
            </div>
          )}

          {!loading && !scannedProduct && (
            <div className="w-full flex flex-col items-center space-y-4">
              {errorMsg ? (
                <div className="w-full bg-rose-50 border border-rose-100 p-4 rounded-2xl flex flex-col items-center text-center space-y-3">
                  <AlertCircle className="w-8 h-8 text-rose-500" />
                  <p className="text-sm font-bold text-rose-800">{errorMsg}</p>
                  <button
                    onClick={handleScanAgain}
                    className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Scan Again
                  </button>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center">
                  <div 
                    id="qr-reader-container" 
                    className="w-full max-w-[280px] bg-slate-900 rounded-2xl overflow-hidden shadow-inner border border-slate-800"
                  ></div>
                  <p className="text-xs text-gray-400 mt-4 text-center">
                    Hold a product barcode or QR code in front of the camera to scan.
                  </p>
                </div>
              )}
            </div>
          )}

          {!loading && scannedProduct && (
            <div className="w-full flex flex-col items-center space-y-5 text-center">
              {/* Product Image */}
              <div className="w-32 h-32 bg-gray-50 rounded-2xl overflow-hidden border border-gray-100 flex items-center justify-center p-2">
                <SafeImage 
                  type="product"
                  contextName={scannedProduct.name}
                  categoryContextName={scannedProduct.category?.name}
                  src={scannedProduct.image_url}
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Product Info */}
              <div className="space-y-1.5">
                <span className="bg-emerald-50 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  {scannedProduct.category?.name}
                </span>
                <h4 className="text-xl font-extrabold text-gray-800">{scannedProduct.name}</h4>
                <p className="text-xs text-gray-400">{scannedProduct.description}</p>
              </div>

              {/* Pricing & Stock */}
              <div className="w-full bg-slate-50 p-4 rounded-2xl flex justify-around items-center border border-slate-100">
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Price</p>
                  <p className="text-lg font-black text-gray-800">
                    ₹{scannedProduct.discount_price !== null ? scannedProduct.discount_price : scannedProduct.price}
                  </p>
                </div>
                
                <div className="h-8 w-px bg-slate-200"></div>

                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Availability</p>
                  <p className={`text-sm font-extrabold ${scannedProduct.stock_quantity > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                    {scannedProduct.stock_quantity > 0 
                      ? `${scannedProduct.stock_quantity} ${scannedProduct.unit} Left` 
                      : 'Out of Stock'}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="w-full flex flex-col gap-2.5 pt-2">
                <button
                  onClick={handleAddToCart}
                  disabled={scannedProduct.stock_quantity <= 0 || addingToCart}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-200 text-white font-bold py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/10 transition-all cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  {addingToCart ? 'Adding...' : t('add_to_cart')}
                </button>
                <button
                  onClick={handleScanAgain}
                  className="w-full border border-gray-200 hover:bg-gray-50 text-gray-600 font-bold py-3 rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Scan Another Product
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
