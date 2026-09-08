import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from .config import settings
from .database import engine, Base
from .routers import (
    auth, categories, products, cart, orders, offers, dashboard, users,
    settings as settings_router, wishlist, reviews, coupons, delivery,
    notifications, suppliers, purchases, stock_movements, pos, analytics,
    branches, stock_transfers, batches, customer_credit, ocr, business_insights,
    chatbot
)

# Create all database tables (simple sqlite DB setup on startup)
Base.metadata.create_all(bind=engine)

def run_migrations():
    import sqlite3
    db_url = settings.DATABASE_URL
    if db_url.startswith("sqlite:///"):
        db_path = db_url.split("sqlite:///")[1]
        # Resolve to absolute path
        if not os.path.isabs(db_path):
            db_path = os.path.abspath(db_path)
            
        if os.path.exists(db_path):
            conn = sqlite3.connect(db_path)
            cursor = conn.cursor()
            
            # Migrate products columns
            products_columns = [
                ("name_ta", "TEXT"),
                ("brand", "TEXT"),
                ("manufacturing_date", "TEXT"),
                ("expiry_date", "TEXT"),
                ("minimum_stock", "INTEGER DEFAULT 10"),
                ("barcode", "TEXT UNIQUE"),
                ("qr_code", "TEXT UNIQUE"),
                ("cost_price", "REAL DEFAULT 0.0")
            ]
            for col_name, col_type in products_columns:
                try:
                    cursor.execute(f"ALTER TABLE products ADD COLUMN {col_name} {col_type}")
                    print(f"Added column {col_name} to products.")
                except sqlite3.OperationalError:
                    pass

            # Migrate users columns
            users_columns = [
                ("is_active", "INTEGER DEFAULT 1")
            ]
            for col_name, col_type in users_columns:
                try:
                    cursor.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}")
                    print(f"Added column {col_name} to users.")
                except sqlite3.OperationalError:
                    pass

            # Migrate orders columns
            orders_columns = [
                ("coupon_code", "TEXT"),
                ("coupon_discount", "REAL DEFAULT 0.0"),
                ("delivery_charge", "REAL DEFAULT 0.0"),
                ("tax_amount", "REAL DEFAULT 0.0"),
                ("estimated_delivery_time", "TEXT"),
                ("pincode", "TEXT"),
                ("order_type", "TEXT DEFAULT 'online'"),
                ("payment_method", "TEXT DEFAULT 'Online'"),
                ("customer_name", "TEXT"),
                ("customer_phone", "TEXT"),
                ("notes", "TEXT"),
                ("branch_id", "INTEGER DEFAULT 1"),
                ("credit_account_id", "INTEGER")
            ]
            for col_name, col_type in orders_columns:
                try:
                    cursor.execute(f"ALTER TABLE orders ADD COLUMN {col_name} {col_type}")
                    print(f"Added column {col_name} to orders.")
                except sqlite3.OperationalError:
                    pass

            # Migrate purchases columns
            purchases_columns = [
                ("branch_id", "INTEGER DEFAULT 1")
            ]
            for col_name, col_type in purchases_columns:
                try:
                    cursor.execute(f"ALTER TABLE purchases ADD COLUMN {col_name} {col_type}")
                    print(f"Added column {col_name} to purchases.")
                except sqlite3.OperationalError:
                    pass

            # Migrate order_items columns
            order_items_columns = [
                ("cost_price", "REAL DEFAULT 0.0")
            ]
            for col_name, col_type in order_items_columns:
                try:
                    cursor.execute(f"ALTER TABLE order_items ADD COLUMN {col_name} {col_type}")
                    print(f"Added column {col_name} to order_items.")
                except sqlite3.OperationalError:
                    pass

            # Seed default Main Branch if no branches exist
            try:
                cursor.execute("SELECT COUNT(*) FROM branches")
                count = cursor.fetchone()[0]
                if count == 0:
                    cursor.execute("""
                        INSERT INTO branches (name, code, manager_name, phone, address, city, pincode, status, created_at)
                        VALUES ('Main Branch', 'MAIN', 'Store Manager', '+91 98765 43210', '123 Gandhi Road, Adyar', 'Chennai', '600020', 'active', CURRENT_TIMESTAMP)
                    """)
                    main_branch_id = cursor.lastrowid
                    print(f"Created default Main Branch (ID={main_branch_id}).")

                    # Sync all existing products into branch_inventory for Main Branch
                    cursor.execute("SELECT id, stock_quantity, minimum_stock FROM products")
                    prods = cursor.fetchall()
                    for p_id, p_stock, p_min in prods:
                        cursor.execute("""
                            INSERT INTO branch_inventory (branch_id, product_id, stock_quantity, minimum_stock, updated_at)
                            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                        """, (main_branch_id, p_id, p_stock or 0, p_min or 10))
                    print(f"Initialized branch inventory for {len(prods)} products in Main Branch.")
            except Exception as e:
                print(f"Branch seed error: {e}")

            conn.commit()
            conn.close()

run_migrations()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API for Nellai Sri Sakthi Store",
    version="1.0.0"
)

# Set up CORS middleware to allow React frontend communication
origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:8000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust in production to specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure upload directory exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

# Mount the uploads folder as static files
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(categories.router, prefix=settings.API_V1_STR)
app.include_router(products.router, prefix=settings.API_V1_STR)
app.include_router(cart.router, prefix=settings.API_V1_STR)
app.include_router(orders.router, prefix=settings.API_V1_STR)
app.include_router(offers.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(users.router, prefix=settings.API_V1_STR)
app.include_router(settings_router.router, prefix=settings.API_V1_STR)
app.include_router(wishlist.router, prefix=settings.API_V1_STR)
app.include_router(reviews.router, prefix=settings.API_V1_STR)
app.include_router(coupons.router, prefix=settings.API_V1_STR)
app.include_router(delivery.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(suppliers.router, prefix=settings.API_V1_STR)
app.include_router(purchases.router, prefix=settings.API_V1_STR)
app.include_router(stock_movements.router, prefix=settings.API_V1_STR)
app.include_router(pos.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(branches.router, prefix=settings.API_V1_STR)
app.include_router(stock_transfers.router, prefix=settings.API_V1_STR)
app.include_router(batches.router, prefix=settings.API_V1_STR)
app.include_router(customer_credit.router, prefix=settings.API_V1_STR)
app.include_router(ocr.router, prefix=settings.API_V1_STR)
app.include_router(business_insights.router, prefix=settings.API_V1_STR)
app.include_router(chatbot.router, prefix=settings.API_V1_STR)

@app.get("/")
def read_root():
    return {
        "message": f"Welcome to {settings.PROJECT_NAME} API!",
        "docs_url": "/docs"
    }

@app.get("/api/health")
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME
    }
