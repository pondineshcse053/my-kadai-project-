import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, ShieldCheck, Truck, RefreshCw, Search, Percent, Flame, Award, Calendar, Layers, PhoneCall } from 'lucide-react';
import { Category, Product, Offer } from '../types';
import { categoryService, productService, offerService } from '../services/api';
import { CategoryCard } from '../components/customer/CategoryCard';
import { ProductCard } from '../components/customer/ProductCard';
import { Loading } from '../components/common/Loading';

export const Home: React.FC = () => {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [cats, prods, offs] = await Promise.all([
          categoryService.list(false),
          productService.list({ all_status: false }),
          offerService.list(false),
        ]);
        setCategories(cats);
        setProducts(prods);
        setOffers(offs);
      } catch (err) {
        console.error('Error loading home data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadHomeData();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  if (loading) {
    return <Loading message="Loading fresh groceries..." fullScreen />;
  }

  // Get active offer banner
  const activeOffer = offers.length > 0 ? offers[0] : null;

  // Filter products for various sections
  const discountProducts = products.filter(
    (p) => p.discount_price !== null && p.discount_price !== undefined
  );
  
  // Today's Offers (take first 4 discounted products)
  const todaysOffers = discountProducts.slice(0, 4);

  // Best Sellers (take first 4 products)
  const bestSellers = products.slice(0, 4);

  // Popular Products (products with rating >= 4.0 or fallback to next slice)
  const popularProducts = products.filter((p) => (p.average_rating || 0) >= 4.0).length >= 2
    ? products.filter((p) => (p.average_rating || 0) >= 4.0).slice(0, 4)
    : products.slice(4, 8);

  // New Arrivals (sorted by ID desc)
  const newArrivals = [...products].sort((a, b) => b.id - a.id).slice(0, 4);

  // Featured Products
  const featuredProducts = products.slice(Math.max(0, Math.floor(products.length / 2) - 2), Math.max(4, Math.floor(products.length / 2) + 2));

  return (
    <div className="space-y-12 pb-16">
      
      {/* Modern Clean Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 text-white min-h-[420px] shadow-2xl border border-emerald-800/40">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_25%,rgba(16,185,129,0.35),transparent_60%)] pointer-events-none"></div>

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-8 sm:p-12 lg:p-14">
          
          {/* Left Text and CTA Content */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Tamil & English Store Main Headline */}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm font-bold px-4 py-1.5 rounded-full backdrop-blur-md">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>உயர்தர மளிகைப் பொருட்கள் • Fresh Groceries & Essentials</span>
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
                <span className="block text-amber-400 font-serif">ஸ்ரீ சக்தி ஸ்டோர்</span>
                <span className="block text-white mt-1">Nellai Sri Sakthi Store</span>
              </h1>
              <p className="text-emerald-200/90 font-semibold text-base sm:text-lg pt-1">
                அரிசி • பருப்பு • மளிகை • எண்ணெய் • மசாலா பொருட்கள்
              </p>
            </div>

            <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
              {activeOffer?.description || 'Flat 10% discount on your first order. Order farm-fresh vegetables, organic staples, premium cooking oils, spices, and daily household essentials.'}
            </p>
            
            {/* Search Bar in Hero */}
            <form onSubmit={handleSearchSubmit} className="relative rounded-2xl overflow-hidden border border-emerald-500/30 bg-white/10 backdrop-blur-md focus-within:ring-2 focus-within:ring-emerald-400 focus-within:bg-white/15 transition-all flex max-w-xl shadow-lg">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-emerald-400">
                <Search className="w-5 h-5" />
              </div>
              <input
                type="text"
                placeholder="Search rice, dals, oils, spices, snacks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="block w-full pl-12 pr-4 py-3.5 bg-transparent placeholder-slate-400 text-sm focus:outline-none text-white font-medium"
              />
              <button
                type="submit"
                className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-6 text-sm transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <span>Search</span>
              </button>
            </form>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold px-6 py-3 rounded-2xl shadow-lg shadow-emerald-500/25 transition-all hover:scale-105"
              >
                <span>Shop Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a 
                href="https://wa.me/919965226896?text=Hello%20Nellai%20Sri%20Sakthi%20Store,%20I%20want%20to%20order%20groceries"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold px-5 py-3 rounded-2xl backdrop-blur-md transition-all hover:scale-105"
              >
                <PhoneCall className="w-4 h-4 text-emerald-400" />
                <span>WhatsApp: 9965226896</span>
              </a>
              {activeOffer?.coupon_code && (
                <div className="border border-amber-500/40 bg-amber-500/15 text-amber-300 px-4 py-3 rounded-2xl text-xs font-mono font-bold tracking-wider flex items-center gap-1.5">
                  <span>Coupon:</span>
                  <span className="text-white font-extrabold">{activeOffer.coupon_code}</span>
                </div>
              )}
            </div>

          </div>

          {/* Right Floating Feature Cards */}
          <div className="lg:col-span-4 hidden lg:flex flex-col gap-4">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 p-5 rounded-2xl shadow-xl">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 text-2xl">
                  🚚
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm">Doorstep Delivery</h3>
                  <p className="text-emerald-200/80 text-xs">Avinashipalayam & Dharapuram Road</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 p-5 rounded-2xl shadow-xl">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 text-2xl">
                  🌾
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm">100% Pure & Fresh</h3>
                  <p className="text-amber-200/80 text-xs">Authentic staples, dals & spices</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 p-5 rounded-2xl shadow-xl">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 text-2xl">
                  🏷️
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm">Best Wholesale Rates</h3>
                  <p className="text-rose-200/80 text-xs">Save up to 20% on everyday essentials</p>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Trust Badges */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { icon: Truck, title: 'Super Fast Delivery', desc: 'Packed carefully and shipped straight to you' },
          { icon: ShieldCheck, title: '100% Quality Guaranteed', desc: 'Carefully handpicked fresh farm produce only' },
          { icon: RefreshCw, title: 'Easy Returns Policy', desc: 'No-questions-asked replacement policy' },
          { icon: Sparkles, title: 'Amazing Daily Offers', desc: 'Save big with hot coupons and discounts' },
        ].map((badge, idx) => {
          const Icon = badge.icon;
          return (
            <div key={idx} className="bg-white border border-gray-100 p-5 rounded-2xl flex gap-4 items-center shadow-sm hover:shadow-md transition-shadow">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-gray-800 text-sm">{badge.title}</h4>
                <p className="text-xs text-gray-400 mt-0.5 leading-tight">{badge.desc}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Shop By Category Section */}
      <section className="space-y-6">
        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-850 tracking-tight flex items-center gap-2">
              <Layers className="w-6 h-6 text-emerald-600" />
              Shop by Category
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              Select a category to browse our fresh inventory
            </p>
          </div>
          <Link 
            to="/categories" 
            className="text-xs sm:text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 group"
          >
            View All Categories
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {categories.slice(0, 10).map((category) => (
            <CategoryCard key={category.id} category={category} />
          ))}
        </div>
      </section>

      {/* Today's Offers / Discount Products Section */}
      {todaysOffers.length > 0 && (
        <section className="space-y-6">
          <div className="flex justify-between items-end">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-gray-850 tracking-tight flex items-center gap-2">
                <Percent className="w-6 h-6 text-rose-500" />
                Today's Offers & Discounts
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Save big on these pocket-friendly deals
              </p>
            </div>
            <Link 
              to="/products" 
              className="text-xs sm:text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 group"
            >
              View All Offers
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {todaysOffers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Best Sellers Section */}
      {bestSellers.length > 0 && (
        <section className="space-y-6">
          <div className="flex justify-between items-end">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-gray-850 tracking-tight flex items-center gap-2">
                <Award className="w-6 h-6 text-amber-500" />
                Best Selling Groceries
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Most popular and frequently ordered essentials
              </p>
            </div>
            <Link 
              to="/products" 
              className="text-xs sm:text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 group"
            >
              View All Products
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Popular Products Section */}
      {popularProducts.length > 0 && (
        <section className="space-y-6">
          <div className="flex justify-between items-end">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-gray-850 tracking-tight flex items-center gap-2">
                <Flame className="w-6 h-6 text-orange-500" />
                Popular Products
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Customer favorites rated highly by shoppers
              </p>
            </div>
            <Link 
              to="/products" 
              className="text-xs sm:text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 group"
            >
              View All Popular
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {popularProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* New Arrivals Section */}
      {newArrivals.length > 0 && (
        <section className="space-y-6">
          <div className="flex justify-between items-end">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-gray-850 tracking-tight flex items-center gap-2">
                <Calendar className="w-6 h-6 text-blue-500" />
                New Arrivals
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Freshly added items ready for your kitchen
              </p>
            </div>
            <Link 
              to="/products" 
              className="text-xs sm:text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 group"
            >
              View All New
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Featured Products Section */}
      {featuredProducts.length > 0 && (
        <section className="space-y-6">
          <div className="flex justify-between items-end">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-gray-850 tracking-tight flex items-center gap-2">
                <Sparkles className="w-6 h-6 text-purple-500" />
                Featured Products
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Specially curated grocery selections
              </p>
            </div>
            <Link 
              to="/products" 
              className="text-xs sm:text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 group"
            >
              View All Featured
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

    </div>
  );
};

export default Home;
