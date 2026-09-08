# Nellai Sri Sakthi Store (ஸ்ரீ சக்தி ஸ்டோர்)
> Modern, Responsive, Enterprise-Grade Grocery & Maligai Store E-Commerce Platform

---

## 🌟 Overview
**Nellai Sri Sakthi Store** is a full-stack, enterprise-ready supermarket management and online shopping platform built specifically for Indian grocery retail. It supports English & Tamil bilingual localization, real-time inventory management, FEFO (First-Expired First-Out) batch tracking, multi-branch stock transfers, POS counter sales billing, customer credit accounts (Udhar Khata), and automated stock restoration.

---

## 🛠️ Tech Stack
- **Frontend**: React 18, TypeScript, Tailwind CSS, Lucide React, Vite
- **Backend**: FastAPI (Python), RESTful APIs, SQLAlchemy ORM, SQLite / MongoDB compatible
- **Authentication**: JWT (JSON Web Tokens) with Role-Based Access Control (`admin` / `customer`)
- **Image Handling**: Local upload directory (`/uploads`) & Cloudinary compatible with automated fallback rendering
- **Payment Methods**: Cash on Delivery (COD) & UPI Instant QR Payment Placeholder

---

## 🚀 Key Features

### 🛒 1. Customer Shopping Experience
- **Bilingual Support**: Instant toggle between English and Tamil (தமிழ்) across all pages.
- **Home Showcase**: Featured items, Top Sellers, Today's Discounts, Special Offers banner slider.
- **11 Curated Categories**:
  1. Rice and Grains (அரிசி மற்றும் தானியங்கள்)
  2. Pulses (பருப்பு வகைகள்)
  3. Oil and Ghee (எண்ணெய் மற்றும் நெய்)
  4. Spices and Masala (மசாலா பொருட்கள்)
  5. Fruits and Vegetables (பழங்கள் மற்றும் காய்கறிகள்)
  6. Snacks and Sweets (தின்பண்டங்கள் மற்றும் இனிப்புகள்)
  7. Beverages (பானங்கள்)
  8. Dairy Products (பால் பொருட்கள்)
  9. Personal Care (தனிநபர் பராமரிப்பு)
  10. Cleaning Products (சுத்தம் செய்யும் பொருட்கள்)
  11. Baby Care (குழந்தை பராமரிப்பு)
- **Product Details**: High-resolution image preview, bilingual product names, brand tags, stock status, star ratings & customer reviews, related products, and instant "Buy Now" checkout.
- **Cart & Dynamic Stock Guard**: Real-time quantity selector (+/-), stock limit checks, expired product blocks, subtotal, delivery charges, and coupon discount calculations.
- **Checkout & Address Book**: Full delivery address fields (District, City, Landmark, Pincode), delivery instructions, and COD/UPI payment methods.
- **Complete Purchase Lifecycle**: Unique Order ID generation (`ORD...`), instant invoice generation, live order tracking timeline (`Pending` $\to$ `Confirmed` $\to$ `Packed` $\to$ `Out for Delivery` $\to$ `Delivered`), and WhatsApp order confirmation button.
- **Order History & Reorder**: Customer past orders log, downloadable invoices, and 1-click reorder.
- **Forgot Password UI**: Clean modal dialog for sending password reset instructions.
- **Mobile Bottom Navigation**: Native app-like bottom navigation bar for mobile shoppers.

### 🛡️ 2. Admin & Store Operations Portal
- **Dashboard Metrics**: Real-time sales, order counts, customer counts, low stock alerts, and today/monthly revenues.
- **POS Billing Terminal**: High-speed counter sales checkout with barcode/QR scanning and instant stock deduction.
- **Product Management**: Add, edit, delete, and filter products with bilingual names, brands, barcodes, minimum stock thresholds, and expiry dates.
- **Category Management**: Create and manage categories with custom image uploads.
- **Order Processing & Stock Restoration**: Filter by status, search by order ID, print invoices, and cancel orders with **automatic stock restoration**.
- **Batch Management & FEFO**: Track purchase batches, cost prices, manufacturing dates, and automated FEFO expiry deduction.
- **Multi-Branch & Stock Transfers**: Manage multiple store branches, request inter-branch stock transfers, approve, dispatch, and receive inventory.
- **Customer Credit (Udhar Khata)**: Maintain store credit ledgers, set credit limits, record partial repayments, and send WhatsApp payment reminders.
- **Supplier Invoice OCR**: Scan supplier invoices to extract items, match with inventory catalog, and create Purchase Orders.
- **AI Business Insights & Restock**: Demand forecasting, dead-stock detection, and profit/loss reports.

---

## 🔑 Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@grocery.com` | `admin123` |
| **Customer** | `customer@grocery.com` | `customer123` |

---

## 🏃 Quick Start Guide

### 1. Prerequisites
- Python 3.10+
- Node.js 18+ and npm

### 2. Backend Setup
```bash
cd backend
# Create and activate virtual environment
python -m venv .venv
.venv\Scripts\activate   # On Windows
# source .venv/bin/activate # On Linux/macOS

# Install dependencies
pip install -r requirements.txt

# Seed Database with all 11 categories & Tamil products
python seed.py

# Start Backend Server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- Backend API will run at: `http://127.0.0.1:8000`
- Interactive Swagger API Docs: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup
```bash
cd frontend

# Install npm packages
npm install

# Start Vite Development Server
npm run dev
```
- Storefront will run at: `http://localhost:5173/`
- Admin Portal: `http://localhost:5173/admin`

---

## 📄 License
All rights reserved © Nellai Sri Sakthi Store.
