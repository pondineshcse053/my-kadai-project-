import React, { useState, useEffect } from 'react';
import { getImageUrl } from '../../services/api';

// Curated high-quality Unsplash image fallbacks for standard grocery store categories
export const categoryFallbacks: { [key: string]: string } = {
  'fruits & vegetables': 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80',
  'grocery & staples': 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=400&q=80',
  'dairy & eggs': 'https://images.unsplash.com/photo-1528498033373-3c6c08e93d79?auto=format&fit=crop&w=400&q=80',
  'beverages': 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=400&q=80',
  'snacks & sweets': 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80',
  'rice & grains': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=400&q=80',
  'pulses': 'https://images.unsplash.com/photo-1547058881-aa0edd92aab3?auto=format&fit=crop&w=400&q=80',
  'oil and ghee': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=400&q=80',
  'cooking oil': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=400&q=80',
  'spices & masala': 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=400&q=80',
  'personal care': 'https://images.unsplash.com/photo-1556229010-aa3f7ff66b24?auto=format&fit=crop&w=400&q=80',
  'household': 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=400&q=80',
  'bakery': 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=400&q=80',
  'frozen foods': 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?auto=format&fit=crop&w=400&q=80',
  'baby care': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=400&q=80'
};

// Unique Unsplash product image fallbacks matching various grocery products
export const productFallbacks: { keyword: string; url: string }[] = [
  { keyword: 'banana', url: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'tomato', url: 'https://images.unsplash.com/photo-1595855759920-86582396756a?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'apple', url: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'potato chip', url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'potato', url: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'rice', url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'sugar', url: 'https://images.unsplash.com/photo-1590794056226-79ef3a8147e1?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'dal', url: 'https://images.unsplash.com/photo-1547058881-aa0edd92aab3?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'toor', url: 'https://images.unsplash.com/photo-1547058881-aa0edd92aab3?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'atta', url: 'https://images.unsplash.com/photo-1574085733277-851d9d856a3a?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'flour', url: 'https://images.unsplash.com/photo-1574085733277-851d9d856a3a?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'wheat', url: 'https://images.unsplash.com/photo-1574085733277-851d9d856a3a?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'milk', url: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'egg', url: 'https://images.unsplash.com/photo-1506976785307-8732e854ad03?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'butter', url: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'ghee', url: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'turmeric', url: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'manjal', url: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'aachi', url: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'sambar', url: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'masala', url: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'juice', url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'tea', url: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'cookie', url: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'biscuit', url: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'chip', url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'coconut', url: 'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?auto=format&fit=crop&w=400&q=80' },
  { keyword: 'oil', url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=400&q=80' }
];

export const getCategoryFallbackImage = (categoryName: string): string => {
  const normalized = categoryName.toLowerCase().trim();
  if (categoryFallbacks[normalized]) {
    return categoryFallbacks[normalized];
  }
  for (const [key, value] of Object.entries(categoryFallbacks)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return value;
    }
  }
  return categoryFallbacks['grocery & staples'];
};

export const getProductFallbackImage = (productName: string, categoryName?: string): string => {
  const normalized = productName.toLowerCase().trim();
  for (const item of productFallbacks) {
    if (normalized.includes(item.keyword)) {
      return item.url;
    }
  }
  if (categoryName) {
    return getCategoryFallbackImage(categoryName);
  }
  return categoryFallbacks['grocery & staples'];
};

// Generate an SVG data URI placeholder that never fails to render
const createSvgPlaceholder = (title: string, category?: string) => {
  const cleanTitle = (title || 'Grocery Item').replace(/[<>&"]/g, '');
  const cleanCat = (category || 'Nellai Sri Sakthi Store').replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#059669" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="#10b981" stop-opacity="0.2"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="200" cy="120" r="50" fill="#10b981" fill-opacity="0.2"/>
    <path d="M185 105 L200 90 L215 105 L215 140 L185 140 Z" fill="#059669" opacity="0.8"/>
    <text x="200" y="200" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" font-weight="bold" fill="#065f46">${cleanTitle}</text>
    <text x="200" y="225" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#047857" opacity="0.8">${cleanCat}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

export const resolveImageUrl = (
  rawSrc?: string | null,
  type: 'category' | 'product' | 'offer' = 'product',
  contextName = '',
  categoryContextName?: string
): string => {
  if (rawSrc && rawSrc.trim()) {
    if (rawSrc.startsWith('http://') || rawSrc.startsWith('https://') || rawSrc.startsWith('data:')) {
      return rawSrc;
    }
    return getImageUrl(rawSrc);
  }
  if (type === 'category') {
    return getCategoryFallbackImage(contextName);
  }
  if (type === 'product') {
    return getProductFallbackImage(contextName, categoryContextName);
  }
  return categoryFallbacks['grocery & staples'];
};

interface SafeImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  type: 'category' | 'product' | 'offer';
  contextName: string;
  categoryContextName?: string;
  containerClassName?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  type,
  contextName,
  categoryContextName,
  className = 'w-full h-full object-cover',
  containerClassName = 'w-full h-full',
  alt,
  ...props
}) => {
  const [currentSrc, setCurrentSrc] = useState<string>(() =>
    resolveImageUrl(src, type, contextName, categoryContextName)
  );
  const [errorStage, setErrorStage] = useState<number>(0);

  useEffect(() => {
    setCurrentSrc(resolveImageUrl(src, type, contextName, categoryContextName));
    setErrorStage(0);
  }, [src, type, contextName, categoryContextName]);

  const handleError = () => {
    if (errorStage === 0) {
      setErrorStage(1);
      // Try fallback Unsplash URL
      if (type === 'product') {
        setCurrentSrc(getProductFallbackImage(contextName, categoryContextName));
      } else if (type === 'category') {
        setCurrentSrc(getCategoryFallbackImage(contextName));
      } else {
        setCurrentSrc(categoryFallbacks['grocery & staples']);
      }
    } else {
      setErrorStage(2);
      // Final guaranteed SVG fallback (works 100% offline & under any network restrictions)
      setCurrentSrc(createSvgPlaceholder(contextName, categoryContextName));
    }
  };

  if (!currentSrc) {
    return (
      <div className={`overflow-hidden ${containerClassName} bg-emerald-50/50 flex items-center justify-center`}>
        <span className="text-xs font-bold text-emerald-700">{contextName}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden ${containerClassName}`}>
      <img
        src={currentSrc}
        alt={alt || contextName}
        className={`${className} transition-transform duration-300`}
        onError={handleError}
        loading="lazy"
        {...props}
      />
    </div>
  );
};

export default SafeImage;
