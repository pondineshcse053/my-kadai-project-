import React, { createContext, useContext, useState } from 'react';

type Language = 'en' | 'ta';

const translations = {
  en: {
    // Navbar & Common
    home: 'Home',
    categories: 'Categories',
    my_orders: 'My Orders',
    cart: 'Cart',
    login: 'Login',
    register: 'Register',
    logout: 'Logout',
    admin_panel: 'Admin Panel',
    store_name: 'Nellai Sri Sakthi Store',
    contact_whatsapp: 'Contact on WhatsApp',
    search_placeholder: 'Search groceries...',
    
    // Product listing / Detail
    add_to_cart: 'Add to Cart',
    out_of_stock: 'Out of Stock',
    low_stock: 'Low Stock',
    price: 'Price',
    original_price: 'Original Price',
    kg: 'kg',
    gram: 'gram',
    litre: 'litre',
    packet: 'packet',
    piece: 'piece',
    manufacturing_date: 'MFG Date',
    expiry_date: 'Expiry Date',
    expired: 'Expired',
    expiring_soon: 'Expiring Soon',
    valid: 'Valid',
    barcode: 'Barcode',
    qr_code: 'QR Code',
    scan_product: 'Scan Product',
    
    // Cart & Checkout
    shopping_cart: 'Shopping Cart',
    subtotal: 'Subtotal',
    discount: 'Discount',
    delivery_charge: 'Delivery Charge',
    total: 'Total',
    checkout: 'Checkout',
    shipping_address: 'Shipping Address',
    phone_number: 'Phone Number',
    place_order: 'Place Order',
    order_success: 'Order placed successfully!',
    whatsapp_confirm: 'Send Order Details on WhatsApp',
    
    // Order Status
    Pending: 'Pending',
    Confirmed: 'Confirmed',
    Packed: 'Packed',
    'Out for Delivery': 'Out for Delivery',
    Delivered: 'Delivered',
    
    // Admin Dashboard / Sidebar
    dashboard: 'Dashboard',
    products: 'Products',
    orders: 'Orders',
    customers: 'Customers',
    offers: 'Offers & Coupons',
    sales_reports: 'Sales Reports',
    store_settings: 'Store Settings',
    total_products: 'Total Products',
    today_orders: 'Today\'s Orders',
    today_sales: 'Today\'s Sales',
    low_stock_products: 'Low Stock Products',
    expired_products: 'Expired Products',
    expiring_soon_products: 'Expiring Soon Products',
    add_product: 'Add Product',
    add_category: 'Add Category',
    view_orders: 'View Orders',
    view_low_stock: 'View Low Stock',
    view_expired: 'View Expired Products'
  },
  ta: {
    // Navbar & Common
    home: 'முகப்பு',
    categories: 'வகைகள்',
    my_orders: 'எனது ஆர்டர்கள்',
    cart: 'கூடை',
    login: 'உள்நுழை',
    register: 'பதிவுசெய்',
    logout: 'வெளியேறு',
    admin_panel: 'நிர்வாக பேனல்',
    store_name: 'நெல்லை ஸ்ரீ சக்தி ஸ்டோர்',
    contact_whatsapp: 'வாட்ஸ்அப்பில் தொடர்பு கொள்ளவும்',
    search_placeholder: 'மளிகை பொருட்களைத் தேடுங்கள்...',
    
    // Product listing / Detail
    add_to_cart: 'கார்ட்டில் சேர்க்க',
    out_of_stock: 'கையிருப்பில் இல்லை',
    low_stock: 'குறைந்த கையிருப்பு',
    price: 'விலை',
    original_price: 'அசல் விலை',
    kg: 'கிலோ',
    gram: 'கிராம்',
    litre: 'லிட்டர்',
    packet: 'பாக்கெட்',
    piece: 'துண்டு',
    manufacturing_date: 'தயாரிப்பு தேதி',
    expiry_date: 'காலாவதி தேதி',
    expired: 'காலாவதியானது',
    expiring_soon: 'விரைவில் காலாவதியாகிறது',
    valid: 'சரியானது',
    barcode: 'பார்கோடு',
    qr_code: 'கியூஆர் கோடு',
    scan_product: 'பொருளை ஸ்கேன் செய்',
    
    // Cart & Checkout
    shopping_cart: 'மளிகை கூடை',
    subtotal: 'கூட்டுத்தொகை',
    discount: 'தள்ளுபடி',
    delivery_charge: 'டெலிவரி கட்டணம்',
    total: 'மொத்தம்',
    checkout: 'செக்அவுட்',
    shipping_address: 'டெலிவரி முகவரி',
    phone_number: 'தொலைபேசி எண்',
    place_order: 'ஆர்டர் செய்ய',
    order_success: 'ஆர்டர் வெற்றிகரமாக சமர்ப்பிக்கப்பட்டது!',
    whatsapp_confirm: 'வாட்ஸ்அப்பில் ஆர்டர் விவரங்களை அனுப்பவும்',
    
    // Order Status
    Pending: 'காத்திருக்கிறது',
    Confirmed: 'உறுதி செய்யப்பட்டது',
    Packed: 'பேக் செய்யப்பட்டது',
    'Out for Delivery': 'டெலிவரிக்கு வெளியே உள்ளது',
    Delivered: 'டெலிவரி செய்யப்பட்டது',
    
    // Admin Dashboard / Sidebar
    dashboard: 'டாஷ்போர்டு',
    products: 'தயாரிப்புகள்',
    orders: 'ஆர்டர்கள்',
    customers: 'வாடிக்கையாளர்கள்',
    offers: 'சலுகைகள் & கூப்பன்கள்',
    sales_reports: 'விற்பனை அறிக்கைகள்',
    store_settings: 'கடை அமைப்புகள்',
    total_products: 'மொத்த தயாரிப்புகள்',
    today_orders: 'இன்றைய ஆர்டர்கள்',
    today_sales: 'இன்றைய விற்பனை',
    low_stock_products: 'குறைந்த இருப்பு தயாரிப்புகள்',
    expired_products: 'காலாவதியான தயாரிப்புகள்',
    expiring_soon_products: 'விரைவில் காலாவதியாகும் தயாரிப்புகள்',
    add_product: 'தயாரிப்பைச் சேர்',
    add_category: 'வகையைச் சேர்',
    view_orders: 'ஆர்டர்களைப் பார்',
    view_low_stock: 'குறைந்த இருப்பைப் பார்',
    view_expired: 'காலாவதியான தயாரிப்புகளைப் பார்'
  }
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: keyof typeof translations['en'] | string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('language') as Language) || 'en';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('language', lang);
  };

  const t = (key: string): string => {
    const dict = translations[language];
    return (dict as any)[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
