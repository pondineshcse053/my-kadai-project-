from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from datetime import datetime, timedelta, time
from typing import List, Optional, Dict
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/stats", response_model=schemas.DashboardStatsResponse)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    # Basic counts
    total_products = db.query(models.Product).count()
    total_categories = db.query(models.Category).count()
    total_customers = db.query(models.User).filter(models.User.role == "customer").count()
    total_suppliers = db.query(models.Supplier).count()
    
    # Today's orders, sales, purchases, profit
    today_start = datetime.combine(datetime.utcnow().date(), time.min)
    
    today_orders = db.query(models.Order).filter(
        models.Order.created_at >= today_start
    ).count()
    
    today_sales_query = db.query(func.sum(models.Order.final_amount)).filter(
        models.Order.created_at >= today_start,
        models.Order.status != "Cancelled"
    ).scalar()
    today_sales = float(today_sales_query) if today_sales_query is not None else 0.0
    
    today_purchases_query = db.query(func.sum(models.Purchase.total_amount)).filter(
        models.Purchase.status == "Received",
        models.Purchase.purchase_date >= today_start
    ).scalar()
    today_purchases = float(today_purchases_query) if today_purchases_query is not None else 0.0
    
    today_profit_query = db.query(func.sum(models.OrderItem.quantity * (models.OrderItem.price - models.OrderItem.cost_price)))\
                           .join(models.Order)\
                           .filter(models.Order.created_at >= today_start, models.Order.status != "Cancelled")\
                           .scalar()
    today_profit = float(today_profit_query) if today_profit_query is not None else 0.0
    
    # Pending orders
    pending_orders = db.query(models.Order).filter(
        models.Order.status == "Pending"
    ).count()
    
    # Date formats for expiry management
    today_str = datetime.utcnow().date().isoformat()
    thirty_days_later_str = (datetime.utcnow().date() + timedelta(days=30)).isoformat()
 
    # Out of stock products count (stock == 0)
    out_of_stock_count = db.query(models.Product).filter(
        models.Product.stock_quantity == 0
    ).count()
 
    # Low stock products count (0 < stock < minimum_stock)
    low_stock_count = db.query(models.Product).filter(
        models.Product.stock_quantity > 0,
        models.Product.stock_quantity < models.Product.minimum_stock
    ).count()
 
    # Expired products count (expiry_date < today)
    expired_count = db.query(models.Product).filter(
        models.Product.expiry_date.isnot(None),
        models.Product.expiry_date != "",
        models.Product.expiry_date < today_str
    ).count()
 
    # Expiring soon products count (today <= expiry_date <= today + 30 days)
    expiring_soon_count = db.query(models.Product).filter(
        models.Product.expiry_date.isnot(None),
        models.Product.expiry_date != "",
        models.Product.expiry_date >= today_str,
        models.Product.expiry_date <= thirty_days_later_str
    ).count()
 
    # Low stock products (defined as less than minimum_stock)
    low_stock = db.query(models.Product)\
        .options(joinedload(models.Product.category))\
        .filter(models.Product.stock_quantity < models.Product.minimum_stock)\
        .all()
        
    # Current inventory valuation
    current_inventory_value_query = db.query(func.sum(models.Product.stock_quantity * models.Product.cost_price)).scalar()
    current_inventory_value = float(current_inventory_value_query) if current_inventory_value_query is not None else 0.0
    
    # Pending supplier payments
    total_purchase_amount_query = db.query(func.sum(models.Purchase.total_amount)).filter(models.Purchase.status != "Cancelled").scalar()
    total_purchase_amount = float(total_purchase_amount_query) if total_purchase_amount_query is not None else 0.0
    total_payments_query = db.query(func.sum(models.SupplierPayment.amount)).scalar()
    total_payments = float(total_payments_query) if total_payments_query is not None else 0.0
    pending_supplier_payments = max(total_purchase_amount - total_payments, 0.0)
        
    # Generate sales report for last 7 days
    sales_report = []
    for i in range(6, -1, -1):
        target_date = datetime.utcnow().date() - timedelta(days=i)
        day_start = datetime.combine(target_date, time.min)
        day_end = datetime.combine(target_date, time.max)
        
        day_sales_val = db.query(func.sum(models.Order.final_amount)).filter(
            models.Order.created_at >= day_start,
            models.Order.created_at <= day_end,
            models.Order.status != "Cancelled"
        ).scalar()
        
        day_orders_count = db.query(models.Order).filter(
            models.Order.created_at >= day_start,
            models.Order.created_at <= day_end
        ).count()
        
        sales_report.append(
            schemas.DailySalesReport(
                date=target_date.strftime("%Y-%m-%d"),
                sales=float(day_sales_val) if day_sales_val is not None else 0.0,
                orders_count=day_orders_count
            )
        )
        
    return schemas.DashboardStatsResponse(
        total_products=total_products,
        total_categories=total_categories,
        total_customers=total_customers,
        total_suppliers=total_suppliers,
        today_orders=today_orders,
        today_sales=today_sales,
        today_purchases=today_purchases,
        today_profit=today_profit,
        pending_orders=pending_orders,
        low_stock_products=low_stock,
        sales_report=sales_report,
        out_of_stock_products_count=out_of_stock_count,
        low_stock_products_count=low_stock_count,
        expired_products_count=expired_count,
        expiring_soon_products_count=expiring_soon_count,
        current_inventory_value=current_inventory_value,
        pending_supplier_payments=pending_supplier_payments
    )

@router.get("/advanced-stats", response_model=schemas.AdvancedStatsResponse)
def get_advanced_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    # Total sales
    total_sales_query = db.query(func.sum(models.Order.final_amount)).filter(
        models.Order.status != "Cancelled"
    ).scalar()
    total_sales = float(total_sales_query) if total_sales_query is not None else 0.0

    # Today's sales
    today_start = datetime.combine(datetime.utcnow().date(), time.min)
    today_sales_query = db.query(func.sum(models.Order.final_amount)).filter(
        models.Order.created_at >= today_start,
        models.Order.status != "Cancelled"
    ).scalar()
    today_sales = float(today_sales_query) if today_sales_query is not None else 0.0

    # Monthly sales (last 30 days)
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    monthly_sales_query = db.query(func.sum(models.Order.final_amount)).filter(
        models.Order.created_at >= thirty_days_ago,
        models.Order.status != "Cancelled"
    ).scalar()
    monthly_sales = float(monthly_sales_query) if monthly_sales_query is not None else 0.0

    # Today's purchases
    today_purchases_query = db.query(func.sum(models.Purchase.total_amount)).filter(
        models.Purchase.status == "Received",
        models.Purchase.purchase_date >= today_start
    ).scalar()
    today_purchases = float(today_purchases_query) if today_purchases_query is not None else 0.0

    # Today's profit
    today_profit_query = db.query(func.sum(models.OrderItem.quantity * (models.OrderItem.price - models.OrderItem.cost_price)))\
                           .join(models.Order)\
                           .filter(models.Order.created_at >= today_start, models.Order.status != "Cancelled")\
                           .scalar()
    today_profit = float(today_profit_query) if today_profit_query is not None else 0.0

    # Total orders, pending orders
    total_orders = db.query(models.Order).count()
    pending_orders = db.query(models.Order).filter(models.Order.status == "Pending").count()
    
    # Total customers & products & suppliers
    total_customers = db.query(models.User).filter(models.User.role == "customer").count()
    total_products = db.query(models.Product).count()
    total_suppliers = db.query(models.Supplier).count()

    # Low stock & out of stock count
    low_stock_count = db.query(models.Product).filter(
        models.Product.stock_quantity > 0,
        models.Product.stock_quantity < models.Product.minimum_stock
    ).count()
    out_of_stock_count = db.query(models.Product).filter(models.Product.stock_quantity == 0).count()

    # Daily sales, purchases, and profit charts (last 7 days)
    daily_sales_chart = []
    daily_purchases_chart = []
    daily_profit_chart = []
    
    for i in range(6, -1, -1):
        target_date = datetime.utcnow().date() - timedelta(days=i)
        day_start = datetime.combine(target_date, time.min)
        day_end = datetime.combine(target_date, time.max)
        
        # Sales
        day_sales = db.query(func.sum(models.Order.final_amount)).filter(
            models.Order.created_at >= day_start,
            models.Order.created_at <= day_end,
            models.Order.status != "Cancelled"
        ).scalar()
        day_orders = db.query(models.Order).filter(
            models.Order.created_at >= day_start,
            models.Order.created_at <= day_end
        ).count()
        daily_sales_chart.append(
            schemas.DailySalesReport(
                date=target_date.strftime("%Y-%m-%d"),
                sales=float(day_sales) if day_sales is not None else 0.0,
                orders_count=day_orders
            )
        )
        
        # Purchases
        day_purchases = db.query(func.sum(models.Purchase.total_amount)).filter(
            models.Purchase.status == "Received",
            models.Purchase.purchase_date >= day_start,
            models.Purchase.purchase_date <= day_end
        ).scalar()
        day_po_count = db.query(models.Purchase).filter(
            models.Purchase.status == "Received",
            models.Purchase.purchase_date >= day_start,
            models.Purchase.purchase_date <= day_end
        ).count()
        daily_purchases_chart.append(
            schemas.DailySalesReport(
                date=target_date.strftime("%Y-%m-%d"),
                sales=float(day_purchases) if day_purchases is not None else 0.0,
                orders_count=day_po_count
            )
        )
        
        # Profit
        day_profit = db.query(func.sum(models.OrderItem.quantity * (models.OrderItem.price - models.OrderItem.cost_price)))\
                       .join(models.Order)\
                       .filter(
                           models.Order.created_at >= day_start,
                           models.Order.created_at <= day_end,
                           models.Order.status != "Cancelled"
                       ).scalar()
        daily_profit_chart.append(
            schemas.DailySalesReport(
                date=target_date.strftime("%Y-%m-%d"),
                sales=float(day_profit) if day_profit is not None else 0.0,
                orders_count=day_orders
            )
        )

    # Category-wise sales
    category_sales_query = db.query(
        models.Category.name,
        func.sum(models.OrderItem.quantity * models.OrderItem.price)
    ).join(models.Product, models.Product.category_id == models.Category.id)\
     .join(models.OrderItem, models.OrderItem.product_id == models.Product.id)\
     .join(models.Order, models.Order.id == models.OrderItem.order_id)\
     .filter(models.Order.status != "Cancelled")\
     .group_by(models.Category.name)\
     .all()

    category_sales_chart = [
        schemas.CategorySalesReport(category_name=row[0], sales=float(row[1]))
        for row in category_sales_query if row[0] is not None
    ]

    # Top-selling products (sorted by quantity)
    top_selling_query = db.query(
        models.OrderItem.product_id,
        models.Product.name,
        func.sum(models.OrderItem.quantity),
        func.sum(models.OrderItem.quantity * models.OrderItem.price),
        func.sum(models.OrderItem.quantity * (models.OrderItem.price - models.OrderItem.cost_price))
    ).join(models.Product, models.Product.id == models.OrderItem.product_id)\
     .join(models.Order, models.Order.id == models.OrderItem.order_id)\
     .filter(models.Order.status != "Cancelled")\
     .group_by(models.OrderItem.product_id, models.Product.name)\
     .order_by(func.sum(models.OrderItem.quantity).desc())\
     .limit(5)\
     .all()

    top_selling_products = [
        schemas.TopSellingProduct(
            product_id=row[0],
            name=row[1],
            quantity_sold=int(row[2]),
            revenue=float(row[3]),
            profit=float(row[4]) if row[4] is not None else 0.0
        )
        for row in top_selling_query
    ]

    # Top-profitable products (sorted by profit)
    top_profitable_query = db.query(
        models.OrderItem.product_id,
        models.Product.name,
        func.sum(models.OrderItem.quantity),
        func.sum(models.OrderItem.quantity * models.OrderItem.price),
        func.sum(models.OrderItem.quantity * (models.OrderItem.price - models.OrderItem.cost_price))
    ).join(models.Product, models.Product.id == models.OrderItem.product_id)\
     .join(models.Order, models.Order.id == models.OrderItem.order_id)\
     .filter(models.Order.status != "Cancelled")\
     .group_by(models.OrderItem.product_id, models.Product.name)\
     .order_by(func.sum(models.OrderItem.quantity * (models.OrderItem.price - models.OrderItem.cost_price)).desc())\
     .limit(5)\
     .all()

    top_profitable_products = [
        schemas.TopSellingProduct(
            product_id=row[0],
            name=row[1],
            quantity_sold=int(row[2]),
            revenue=float(row[3]),
            profit=float(row[4]) if row[4] is not None else 0.0
        )
        for row in top_profitable_query
    ]

    # Recent orders (last 5)
    recent_orders = db.query(models.Order).options(
        joinedload(models.Order.items).joinedload(models.OrderItem.product),
        joinedload(models.Order.user)
    ).order_by(models.Order.created_at.desc()).limit(5).all()

    # Low stock products
    low_stock_products = db.query(models.Product).options(
        joinedload(models.Product.category)
    ).filter(
        models.Product.stock_quantity < models.Product.minimum_stock
    ).order_by(models.Product.stock_quantity.asc()).all()

    # Expiring soon / expired products
    today_str = datetime.utcnow().date().isoformat()
    thirty_days_later_str = (datetime.utcnow().date() + timedelta(days=30)).isoformat()
    expiring_products = db.query(models.Product).options(
        joinedload(models.Product.category)
    ).filter(
        models.Product.expiry_date.isnot(None),
        models.Product.expiry_date != "",
        models.Product.expiry_date <= thirty_days_later_str
    ).order_by(models.Product.expiry_date.asc()).all()

    # Current inventory valuation
    current_inventory_value_query = db.query(func.sum(models.Product.stock_quantity * models.Product.cost_price)).scalar()
    current_inventory_value = float(current_inventory_value_query) if current_inventory_value_query is not None else 0.0
    
    # Pending supplier payments
    total_purchase_amount_query = db.query(func.sum(models.Purchase.total_amount)).filter(models.Purchase.status != "Cancelled").scalar()
    total_purchase_amount = float(total_purchase_amount_query) if total_purchase_amount_query is not None else 0.0
    total_payments_query = db.query(func.sum(models.SupplierPayment.amount)).scalar()
    total_payments = float(total_payments_query) if total_payments_query is not None else 0.0
    pending_supplier_payments = max(total_purchase_amount - total_payments, 0.0)

    # Recent purchases (last 5)
    recent_purchases = db.query(models.Purchase).options(
        joinedload(models.Purchase.supplier)
    ).order_by(models.Purchase.purchase_date.desc()).limit(5).all()

    return schemas.AdvancedStatsResponse(
        total_sales=total_sales,
        today_sales=today_sales,
        monthly_sales=monthly_sales,
        total_orders=total_orders,
        pending_orders=pending_orders,
        total_customers=total_customers,
        total_products=total_products,
        total_suppliers=total_suppliers,
        today_purchases=today_purchases,
        today_profit=today_profit,
        low_stock_count=low_stock_count,
        out_of_stock_count=out_of_stock_count,
        daily_sales_chart=daily_sales_chart,
        daily_purchases_chart=daily_purchases_chart,
        daily_profit_chart=daily_profit_chart,
        category_sales_chart=category_sales_chart,
        top_selling_products=top_selling_products,
        top_profitable_products=top_profitable_products,
        recent_orders=recent_orders,
        low_stock_products=low_stock_products,
        expiring_products=expiring_products,
        current_inventory_value=current_inventory_value,
        pending_supplier_payments=pending_supplier_payments,
        recent_purchases=recent_purchases
    )


# ----------------- NEW PROFITABILITY & SUPPLIER REPORT ENDPOINTS -----------------

@router.get("/profit-loss", response_model=schemas.DetailedProfitLossResponse)
def get_profit_loss_summary(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    query = db.query(models.Order).filter(models.Order.status != "Cancelled")
    
    if start_date:
        query = query.filter(models.Order.created_at >= datetime.fromisoformat(start_date))
    if end_date:
        query = query.filter(models.Order.created_at <= datetime.fromisoformat(end_date))
        
    orders = query.all()
    
    pos_orders = [o for o in orders if o.order_type == "pos"]
    online_orders = [o for o in orders if o.order_type != "pos"]
    
    pos_sales = sum(o.final_amount for o in pos_orders)
    online_sales = sum(o.final_amount for o in online_orders)
    sales_revenue = pos_sales + online_sales
    
    # Calculate total product cost based on OrderItems
    order_ids = [o.id for o in orders]
    product_cost = 0.0
    if order_ids:
        cost_val = db.query(func.sum(models.OrderItem.quantity * models.OrderItem.cost_price))\
                     .filter(models.OrderItem.order_id.in_(order_ids))\
                     .scalar()
        product_cost = float(cost_val) if cost_val is not None else 0.0
                     
    gross_profit = sales_revenue - product_cost
    margin = (gross_profit / sales_revenue * 100.0) if sales_revenue > 0 else 0.0
    avg_order_val = (sales_revenue / len(orders)) if orders else 0.0
    
    return schemas.DetailedProfitLossResponse(
        sales_revenue=round(sales_revenue, 2),
        pos_sales=round(pos_sales, 2),
        online_sales=round(online_sales, 2),
        pos_orders_count=len(pos_orders),
        online_orders_count=len(online_orders),
        total_orders_count=len(orders),
        product_cost=round(product_cost, 2),
        gross_profit=round(gross_profit, 2),
        profit_margin_percent=round(margin, 2),
        average_order_value=round(avg_order_val, 2)
    )


@router.get("/reports/products-profit", response_model=List[schemas.ProductProfitabilityRow])
def get_products_profit_report(
    search: Optional[str] = None,
    category_id: Optional[int] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    sort_by: Optional[str] = "profit",  # "profit", "revenue", "qty"
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    query = db.query(
        models.Product.id,
        models.Product.name,
        models.Category.name.label("category_name"),
        func.sum(models.OrderItem.quantity).label("units_sold"),
        models.Product.price.label("selling_price"),
        func.avg(models.OrderItem.cost_price).label("average_cost_price"),
        func.sum(models.OrderItem.quantity * models.OrderItem.price).label("revenue"),
        func.sum(models.OrderItem.quantity * models.OrderItem.cost_price).label("cost"),
        models.Product.unit
    ).join(models.Product, models.Product.id == models.OrderItem.product_id)\
     .join(models.Category, models.Category.id == models.Product.category_id)\
     .join(models.Order, models.Order.id == models.OrderItem.order_id)\
     .filter(models.Order.status != "Cancelled")
     
    if search:
        query = query.filter(models.Product.name.like(f"%{search}%"))
    if category_id:
        query = query.filter(models.Product.category_id == category_id)
    if start_date:
        query = query.filter(models.Order.created_at >= datetime.fromisoformat(start_date))
    if end_date:
        query = query.filter(models.Order.created_at <= datetime.fromisoformat(end_date))
        
    query = query.group_by(models.Product.id, models.Product.name, models.Category.name, models.Product.price, models.Product.unit)
    
    rows = query.all()
    
    report = []
    for r in rows:
        units_sold = int(r.units_sold) if r.units_sold else 0
        revenue = float(r.revenue) if r.revenue else 0.0
        cost = float(r.cost) if r.cost else 0.0
        profit = revenue - cost
        margin = (profit / revenue * 100.0) if revenue > 0 else 0.0
        
        avg_cost = float(r.average_cost_price) if r.average_cost_price is not None else 0.0
        
        report.append(
            schemas.ProductProfitabilityRow(
                product_id=r.id,
                product_name=r.name,
                category_name=r.category_name,
                units_sold=units_sold,
                selling_price=float(r.selling_price),
                average_cost_price=round(avg_cost, 2),
                revenue=round(revenue, 2),
                cost=round(cost, 2),
                profit=round(profit, 2),
                profit_margin_percent=round(margin, 2),
                unit=r.unit
            )
        )
        
    # Sort results
    if sort_by == "revenue":
        report.sort(key=lambda x: x.revenue, reverse=True)
    elif sort_by == "profit":
        report.sort(key=lambda x: x.profit, reverse=True)
    elif sort_by == "qty":
        report.sort(key=lambda x: x.units_sold, reverse=True)
        
    return report


@router.get("/reports/suppliers-purchase", response_model=List[schemas.SupplierPurchaseReportRow])
def get_suppliers_purchase_report(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    suppliers = db.query(models.Supplier).all()
    report = []
    
    for sup in suppliers:
        purchase_query = db.query(models.Purchase).filter(
            models.Purchase.supplier_id == sup.id,
            models.Purchase.status != "Cancelled"
        )
        
        if start_date:
            purchase_query = purchase_query.filter(models.Purchase.purchase_date >= datetime.fromisoformat(start_date))
        if end_date:
            purchase_query = purchase_query.filter(models.Purchase.purchase_date <= datetime.fromisoformat(end_date))
            
        purchases = purchase_query.all()
        
        total_purchases = len(purchases)
        purchase_amount = sum(p.total_amount for p in purchases)
        
        # Calculate payments
        payments_query = db.query(models.SupplierPayment).filter(
            models.SupplierPayment.supplier_id == sup.id
        )
        if start_date:
            payments_query = payments_query.filter(models.SupplierPayment.payment_date >= datetime.fromisoformat(start_date))
        if end_date:
            payments_query = payments_query.filter(models.SupplierPayment.payment_date <= datetime.fromisoformat(end_date))
            
        payments = payments_query.all()
        paid_amount = sum(pay.amount for pay in payments)
        pending_amount = max(purchase_amount - paid_amount, 0.0)
        
        last_purchase = db.query(models.Purchase.purchase_date).filter(
            models.Purchase.supplier_id == sup.id,
            models.Purchase.status != "Cancelled"
        ).order_by(models.Purchase.purchase_date.desc()).first()
        
        last_purchase_date = last_purchase[0].strftime("%Y-%m-%d") if last_purchase else None
        
        report.append(
            schemas.SupplierPurchaseReportRow(
                supplier_name=sup.name,
                company_name=sup.company_name,
                total_purchases=total_purchases,
                purchase_amount=round(purchase_amount, 2),
                paid_amount=round(paid_amount, 2),
                pending_amount=round(pending_amount, 2),
                last_purchase_date=last_purchase_date
            )
        )
        
    return report
