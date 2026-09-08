import math
import re
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, desc, and_, or_
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta, time
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/analytics", tags=["AI & Analytics"])

# ==============================================================================
# 1. AI SALES PREDICTION
# ==============================================================================
@router.get("/sales-prediction", response_model=schemas.SalesPredictionResponse)
def get_sales_prediction(
    category_id: Optional[int] = None,
    horizon_days: int = 7,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    """
    Forecasting future customer demand based on historical database sales records.
    Uses sales velocity, moving averages, and order trend analysis.
    """
    now = datetime.utcnow()
    seven_days_ago = now - timedelta(days=7)
    thirty_days_ago = now - timedelta(days=30)
    sixty_days_ago = now - timedelta(days=60)

    # Base query for products
    prod_query = db.query(models.Product).options(
        joinedload(models.Product.category)
    ).filter(models.Product.status == "active")

    if category_id:
        prod_query = prod_query.filter(models.Product.category_id == category_id)

    products = prod_query.order_by(models.Product.name.asc()).all()

    prediction_items: List[schemas.SalesPredictionItem] = []
    high_demand_count = 0
    total_analyzed = len(products)
    has_insufficient = False

    for prod in products:
        # Sales in last 7 days
        sales_7d_val = db.query(func.sum(models.OrderItem.quantity))\
            .join(models.Order, models.Order.id == models.OrderItem.order_id)\
            .filter(
                models.OrderItem.product_id == prod.id,
                models.Order.created_at >= seven_days_ago,
                models.Order.status != "Cancelled"
            ).scalar() or 0

        # Sales in last 30 days
        sales_30d_val = db.query(func.sum(models.OrderItem.quantity))\
            .join(models.Order, models.Order.id == models.OrderItem.order_id)\
            .filter(
                models.OrderItem.product_id == prod.id,
                models.Order.created_at >= thirty_days_ago,
                models.Order.status != "Cancelled"
            ).scalar() or 0

        # Sales in previous 30-day period (31-60 days ago) for trend detection
        sales_prev_30d_val = db.query(func.sum(models.OrderItem.quantity))\
            .join(models.Order, models.Order.id == models.OrderItem.order_id)\
            .filter(
                models.OrderItem.product_id == prod.id,
                models.Order.created_at >= sixty_days_ago,
                models.Order.created_at < thirty_days_ago,
                models.Order.status != "Cancelled"
            ).scalar() or 0

        # Total order line occurrences for this product
        order_line_count = db.query(models.OrderItem)\
            .join(models.Order, models.Order.id == models.OrderItem.order_id)\
            .filter(
                models.OrderItem.product_id == prod.id,
                models.Order.status != "Cancelled"
            ).count()

        # Practical forecasting calculation
        # Calculate weighted daily sales velocity
        daily_vel_7d = sales_7d_val / 7.0
        daily_vel_30d = sales_30d_val / 30.0

        if sales_30d_val > 0:
            # Weighted velocity (60% weight on recent 7d velocity, 40% on 30d baseline)
            avg_daily_sales = round((daily_vel_7d * 0.6) + (daily_vel_30d * 0.4), 2)
            
            # Trend factor based on acceleration
            if sales_prev_30d_val > 0:
                growth_rate = (sales_30d_val - sales_prev_30d_val) / float(sales_prev_30d_val)
                # Dampen extreme outliers
                trend_factor = max(0.8, min(1.35, 1.0 + (growth_rate * 0.5)))
            else:
                trend_factor = 1.05 if sales_7d_val > 0 else 1.0
        elif sales_7d_val > 0:
            avg_daily_sales = round(daily_vel_7d, 2)
            trend_factor = 1.0
        else:
            avg_daily_sales = 0.0
            trend_factor = 1.0

        # Predict future demand for 7, 14, 30 days
        pred_7d = round(avg_daily_sales * 7.0 * trend_factor, 1)
        pred_14d = round(avg_daily_sales * 14.0 * trend_factor, 1)
        pred_30d = round(avg_daily_sales * 30.0 * trend_factor, 1)

        expected_shortage_7d = max(0.0, round(pred_7d - prod.stock_quantity, 1))

        # Confidence assessment based on empirical observation count
        if order_line_count == 0 or (sales_30d_val == 0 and sales_7d_val == 0):
            confidence_score = "Insufficient Data"
            confidence_percentage = 0.0
            insufficient_data = True
            has_insufficient = True
            demand_trend = "LOW DEMAND"
            recommended_purchase = prod.minimum_stock if prod.stock_quantity < prod.minimum_stock else 0
        elif order_line_count < 3:
            confidence_score = "Low"
            confidence_percentage = 45.0
            insufficient_data = False
            demand_trend = "HIGH DEMAND" if expected_shortage_7d > 0 else ("STOCK SUFFICIENT" if pred_7d > 0 else "LOW DEMAND")
            recommended_purchase = max(int(math.ceil(pred_14d + prod.minimum_stock - prod.stock_quantity)), 0)
        elif order_line_count < 8:
            confidence_score = "Medium"
            confidence_percentage = 75.0
            insufficient_data = False
            demand_trend = "HIGH DEMAND" if expected_shortage_7d > 0 else ("STOCK SUFFICIENT" if pred_7d > 0 else "LOW DEMAND")
            recommended_purchase = max(int(math.ceil(pred_14d + prod.minimum_stock - prod.stock_quantity)), 0)
        else:
            confidence_score = "High"
            confidence_percentage = 92.0
            insufficient_data = False
            demand_trend = "HIGH DEMAND" if expected_shortage_7d > 0 else ("STOCK SUFFICIENT" if pred_7d > 0 else "LOW DEMAND")
            recommended_purchase = max(int(math.ceil(pred_14d + prod.minimum_stock - prod.stock_quantity)), 0)

        if demand_trend == "HIGH DEMAND":
            high_demand_count += 1

        prediction_items.append(
            schemas.SalesPredictionItem(
                product_id=prod.id,
                product_name=prod.name,
                category_name=prod.category.name if prod.category else "General",
                unit=prod.unit,
                current_stock=prod.stock_quantity,
                historical_sales_7d=int(sales_7d_val),
                historical_sales_30d=int(sales_30d_val),
                predicted_7d_demand=pred_7d,
                predicted_14d_demand=pred_14d,
                predicted_30d_demand=pred_30d,
                expected_shortage_7d=expected_shortage_7d,
                demand_trend=demand_trend,
                confidence_score=confidence_score,
                confidence_percentage=confidence_percentage,
                recommended_purchase_qty=recommended_purchase,
                insufficient_data=insufficient_data,
                data_points=order_line_count,
                daily_average_sales=avg_daily_sales
            )
        )

    notice = "Some products have insufficient historical sales data for reliable predictions." if has_insufficient else None

    # Sort items: High demand & expected shortage first
    prediction_items.sort(key=lambda x: (x.expected_shortage_7d, x.predicted_7d_demand), reverse=True)

    return schemas.SalesPredictionResponse(
        predictions=prediction_items,
        total_analyzed=total_analyzed,
        high_demand_count=high_demand_count,
        insufficient_data_notice=notice
    )


# ==============================================================================
# 2. SMART RESTOCK RECOMMENDATION
# ==============================================================================
@router.get("/smart-restock", response_model=schemas.SmartRestockResponse)
def get_smart_restock_recommendations(
    category_id: Optional[int] = None,
    urgency: Optional[str] = None,  # "ORDER_NOW", "ORDER_SOON", "STOCK_SUFFICIENT"
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    """
    Analyzes current stock, reorder levels, average daily sales velocity,
    lead times, and shelf life to generate actionable restock recommendations.
    """
    now = datetime.utcnow()
    thirty_days_ago = now - timedelta(days=30)

    prod_query = db.query(models.Product).options(
        joinedload(models.Product.category)
    ).filter(models.Product.status == "active")

    if category_id:
        prod_query = prod_query.filter(models.Product.category_id == category_id)

    products = prod_query.all()

    items: List[schemas.SmartRestockItem] = []
    order_now_count = 0
    order_soon_count = 0
    stock_sufficient_count = 0
    total_estimated_cost = 0.0

    for prod in products:
        # Sales in last 30 days
        sales_30d = db.query(func.sum(models.OrderItem.quantity))\
            .join(models.Order, models.Order.id == models.OrderItem.order_id)\
            .filter(
                models.OrderItem.product_id == prod.id,
                models.Order.created_at >= thirty_days_ago,
                models.Order.status != "Cancelled"
            ).scalar() or 0

        avg_daily_sales = round(sales_30d / 30.0, 2)
        min_stock = prod.minimum_stock or 10

        # Estimated days of stock remaining
        if prod.stock_quantity <= 0:
            estimated_days = 0.0
        elif avg_daily_sales > 0:
            estimated_days = round(prod.stock_quantity / avg_daily_sales, 1)
        else:
            estimated_days = 999.0

        # Determine recommendation urgency level
        if prod.stock_quantity <= 0 or prod.stock_quantity < min_stock or (avg_daily_sales > 0 and estimated_days <= 3.0):
            rec_level = "ORDER_NOW"
            rec_label = "🔴 Order Now"
            order_now_count += 1
            # Buffer for 21 days + minimum buffer
            target_buffer = max(int(math.ceil(avg_daily_sales * 21)), min_stock * 2)
            recommended_qty = max(target_buffer + min_stock - prod.stock_quantity, min_stock)
        elif prod.stock_quantity <= min_stock * 1.5 or (avg_daily_sales > 0 and estimated_days <= 7.0):
            rec_level = "ORDER_SOON"
            rec_label = "🟠 Order Soon"
            order_soon_count += 1
            # Buffer for 14 days
            target_buffer = max(int(math.ceil(avg_daily_sales * 14)), min_stock)
            recommended_qty = max(target_buffer + min_stock - prod.stock_quantity, min_stock // 2)
        else:
            rec_level = "STOCK_SUFFICIENT"
            rec_label = "🟢 Stock Sufficient"
            stock_sufficient_count += 1
            recommended_qty = 0

        # Find preferred supplier from past purchases
        last_purchase_item = db.query(models.PurchaseItem)\
            .join(models.Purchase, models.Purchase.id == models.PurchaseItem.purchase_id)\
            .options(joinedload(models.PurchaseItem.purchase).joinedload(models.Purchase.supplier))\
            .filter(models.PurchaseItem.product_id == prod.id)\
            .order_by(models.Purchase.purchase_date.desc())\
            .first()

        supplier_id = None
        supplier_name = None
        cost_price = prod.cost_price or (prod.price * 0.75)

        if last_purchase_item and last_purchase_item.purchase and last_purchase_item.purchase.supplier:
            supplier_id = last_purchase_item.purchase.supplier.id
            supplier_name = last_purchase_item.purchase.supplier.name
            cost_price = last_purchase_item.cost_price or cost_price
        else:
            # Fallback to first available active supplier if any
            first_supplier = db.query(models.Supplier).filter(models.Supplier.status == "active").first()
            if first_supplier:
                supplier_id = first_supplier.id
                supplier_name = first_supplier.name

        est_cost = round(recommended_qty * cost_price, 2)
        if rec_level in ["ORDER_NOW", "ORDER_SOON"]:
            total_estimated_cost += est_cost

        # Urgency filter
        if urgency and rec_level != urgency:
            continue

        items.append(
            schemas.SmartRestockItem(
                product_id=prod.id,
                product_name=prod.name,
                category_name=prod.category.name if prod.category else "General",
                unit=prod.unit,
                current_stock=prod.stock_quantity,
                minimum_stock=min_stock,
                average_daily_sales=avg_daily_sales,
                sales_velocity_30d=int(sales_30d),
                estimated_days_of_stock=estimated_days,
                reorder_level=min_stock,
                recommended_order_quantity=recommended_qty,
                recommendation_level=rec_level,
                recommendation_label=rec_label,
                preferred_supplier_id=supplier_id,
                preferred_supplier_name=supplier_name,
                cost_price=cost_price,
                estimated_order_cost=est_cost,
                expiry_date=prod.expiry_date
            )
        )

    # Sort: ORDER_NOW first, then ORDER_SOON, then lowest days of stock
    urgency_order = {"ORDER_NOW": 0, "ORDER_SOON": 1, "STOCK_SUFFICIENT": 2}
    items.sort(key=lambda x: (urgency_order.get(x.recommendation_level, 3), x.estimated_days_of_stock, x.current_stock))

    return schemas.SmartRestockResponse(
        items=items,
        order_now_count=order_now_count,
        order_soon_count=order_soon_count,
        stock_sufficient_count=stock_sufficient_count,
        total_estimated_cost=round(total_estimated_cost, 2)
    )


# ==============================================================================
# 3. SLOW-MOVING PRODUCT ANALYSIS
# ==============================================================================
@router.get("/slow-moving", response_model=schemas.SlowMovingResponse)
def get_slow_moving_products(
    days: int = 30,
    category_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    """
    Identifies stagnant or low-velocity inventory across configurable periods (7, 30, 60, 90 days),
    quantifying locked capital and recommending liquidation or combo strategies.
    """
    if days not in [7, 30, 60, 90]:
        days = 30

    now = datetime.utcnow()
    period_start = now - timedelta(days=days)

    prod_query = db.query(models.Product).options(
        joinedload(models.Product.category)
    ).filter(models.Product.status == "active")

    if category_id:
        prod_query = prod_query.filter(models.Product.category_id == category_id)

    products = prod_query.all()

    slow_items: List[schemas.SlowMovingProductItem] = []
    slow_count = 0
    no_sales_count = 0
    total_stagnant_val = 0.0

    for prod in products:
        # Units sold in selected period
        units_sold = db.query(func.sum(models.OrderItem.quantity))\
            .join(models.Order, models.Order.id == models.OrderItem.order_id)\
            .filter(
                models.OrderItem.product_id == prod.id,
                models.Order.created_at >= period_start,
                models.Order.status != "Cancelled"
            ).scalar() or 0

        # Revenue in period
        revenue_val = db.query(func.sum(models.OrderItem.quantity * models.OrderItem.price))\
            .join(models.Order, models.Order.id == models.OrderItem.order_id)\
            .filter(
                models.OrderItem.product_id == prod.id,
                models.Order.created_at >= period_start,
                models.Order.status != "Cancelled"
            ).scalar() or 0.0

        # Most recent sale date
        last_sale = db.query(models.Order.created_at)\
            .join(models.OrderItem, models.OrderItem.order_id == models.Order.id)\
            .filter(
                models.OrderItem.product_id == prod.id,
                models.Order.status != "Cancelled"
            )\
            .order_by(models.Order.created_at.desc())\
            .first()

        days_since_last_sale = None
        last_sale_str = None
        if last_sale and last_sale[0]:
            days_since_last_sale = (now - last_sale[0]).days
            last_sale_str = last_sale[0].strftime("%Y-%m-%d")

        cost_price = prod.cost_price or (prod.price * 0.75)
        stock_value = round(prod.stock_quantity * cost_price, 2)

        # Thresholds adjusted for period length
        fast_threshold = 15 if days >= 30 else (5 if days == 7 else 30)
        normal_threshold = 5 if days >= 30 else (2 if days == 7 else 10)

        if units_sold >= fast_threshold:
            status_str = "Fast Moving"
            trend_str = "Fast Moving"
            rec_action = "Maintain optimal buffer"
            rec_details = "Sales velocity is strong. Ensure reorders are placed before stock dips below minimum."
        elif units_sold >= normal_threshold:
            status_str = "Normal"
            trend_str = "Normal"
            rec_action = "Monitor steady stock"
            rec_details = "Regular consumption velocity observed. Continue standard procurement schedule."
        elif units_sold > 0:
            status_str = "Slow Moving"
            trend_str = "Slow Moving"
            slow_count += 1
            if prod.stock_quantity > 0:
                total_stagnant_val += stock_value
            rec_action = "Create 10-15% discount offer"
            rec_details = f"Only {units_sold} {prod.unit} sold in {days} days. Apply a flash discount or bundle with fast-moving staples."
        else:
            status_str = "No Sales"
            trend_str = "No Sales"
            no_sales_count += 1
            if prod.stock_quantity > 0:
                total_stagnant_val += stock_value
            rec_action = "Bundle in promotional combo & halt reorders"
            rec_details = f"Zero units sold in the last {days} days. Create a clearance combo offer and freeze further purchase orders."

        slow_items.append(
            schemas.SlowMovingProductItem(
                product_id=prod.id,
                product_name=prod.name,
                category_name=prod.category.name if prod.category else "General",
                unit=prod.unit,
                current_stock=prod.stock_quantity,
                cost_price=cost_price,
                selling_price=prod.price,
                stock_value=stock_value,
                units_sold_in_period=int(units_sold),
                revenue_in_period=float(revenue_val),
                days_since_last_sale=days_since_last_sale,
                last_sale_date=last_sale_str,
                sales_trend=trend_str,
                status=status_str,
                recommended_action=rec_action,
                recommendation_details=rec_details
            )
        )

    # Sort: No Sales & Slow Moving with highest locked capital first
    status_sort = {"No Sales": 0, "Slow Moving": 1, "Normal": 2, "Fast Moving": 3}
    slow_items.sort(key=lambda x: (status_sort.get(x.status, 4), -x.stock_value))

    return schemas.SlowMovingResponse(
        products=slow_items,
        period_days=days,
        slow_moving_count=slow_count,
        no_sales_count=no_sales_count,
        total_stagnant_stock_value=round(total_stagnant_val, 2)
    )


# ==============================================================================
# 4. AI ADMIN ASSISTANT
# ==============================================================================
@router.post("/ai-assistant", response_model=schemas.AIAssistantResponse)
def query_ai_assistant(
    query_in: schemas.AIAssistantQuery,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    """
    Natural-Language AI Assistant for Store Admin.
    Executes actual SQL queries over the live store database to provide
    accurate, mathematically grounded answers with breakdown metrics.
    """
    raw_query = query_in.query.lower().strip()
    now = datetime.utcnow()
    today_start = datetime.combine(now.date(), time.min)
    month_start = datetime(now.year, now.month, 1)

    # Default fallback
    category = "general"
    confidence = 0.95
    breakdown = None
    data_table = None
    followups = [
        "Today's sales evlo?",
        "Which products are low stock?",
        "Which product sold the most?",
        "Show pending orders",
        "Which products are expiring soon?",
        "What is this month's revenue?",
        "Which products are slow moving?"
    ]

    # 1. TODAY'S SALES / REVENUE (Including Tanglish: "Today's sales evlo?")
    if re.search(r"\b(today('?s)?|today)\b.*\b(sale|sales|revenue|earn|earned|collection|evlo|evvalavu)\b", raw_query) or \
       re.search(r"\b(how much did we sell today|today sales|sales today|sales evlo|today'?s sales evlo)\b", raw_query):
        category = "sales_today"
        orders_today = db.query(models.Order).filter(
            models.Order.created_at >= today_start,
            models.Order.status != "Cancelled"
        ).all()

        pos_orders = [o for o in orders_today if o.order_type == "pos"]
        online_orders = [o for o in orders_today if o.order_type != "pos"]

        pos_sales = sum(o.final_amount for o in pos_orders)
        online_sales = sum(o.final_amount for o in online_orders)
        total_sales = pos_sales + online_sales

        breakdown = {
            "Total Sales Revenue": f"₹{total_sales:,.2f}",
            "POS Counter Sales": f"₹{pos_sales:,.2f} ({len(pos_orders)} orders)",
            "Online Website Orders": f"₹{online_sales:,.2f} ({len(online_orders)} orders)",
            "Total Orders Count": len(orders_today)
        }

        if len(orders_today) == 0:
            answer = "Today's sales so far are **₹0.00** with 0 completed orders recorded in the database."
        else:
            answer = (
                f"Today's total sales revenue is **₹{total_sales:,.2f}** across **{len(orders_today)} orders**.\n\n"
                f"• **POS Counter Sales:** ₹{pos_sales:,.2f} ({len(pos_orders)} bills)\n"
                f"• **Online Orders:** ₹{online_sales:,.2f} ({len(online_orders)} orders)"
            )

    # 1.5. THIS MONTH'S REVENUE
    elif re.search(r"\b(month('?s)?|monthly)\b.*\b(revenue|sale|sales|collection|turnover)\b", raw_query) or \
         re.search(r"\b(what is this month'?s? revenue|month revenue|this month sales)\b", raw_query):
        category = "monthly_revenue"
        month_orders = db.query(models.Order).filter(
            models.Order.created_at >= month_start,
            models.Order.status != "Cancelled"
        ).all()
        
        pos_orders = [o for o in month_orders if o.order_type == "pos"]
        online_orders = [o for o in month_orders if o.order_type != "pos"]
        total_revenue = sum(o.final_amount for o in month_orders)

        breakdown = {
            "Month": now.strftime("%B %Y"),
            "Total Monthly Revenue": f"₹{total_revenue:,.2f}",
            "Total Orders": len(month_orders),
            "POS Orders": f"₹{sum(o.final_amount for o in pos_orders):,.2f} ({len(pos_orders)} bills)",
            "Online Orders": f"₹{sum(o.final_amount for o in online_orders):,.2f} ({len(online_orders)} orders)"
        }

        answer = (
            f"For **{now.strftime('%B %Y')}**, store revenue stands at **₹{total_revenue:,.2f}** from **{len(month_orders)} completed orders**.\n\n"
            f"• **POS Sales:** ₹{sum(o.final_amount for o in pos_orders):,.2f} ({len(pos_orders)} bills)\n"
            f"• **Online Orders:** ₹{sum(o.final_amount for o in online_orders):,.2f} ({len(online_orders)} orders)"
        )

    # 1.6. PENDING ORDERS
    elif re.search(r"\b(pending|processing|unfulfilled|open)\b.*\b(order|orders)\b", raw_query) or \
         re.search(r"\b(show pending orders|pending orders)\b", raw_query):
        category = "pending_orders"
        pending_orders = db.query(models.Order).filter(
            models.Order.status.in_(["Pending", "Confirmed", "Packed"])
        ).order_by(models.Order.created_at.desc()).all()

        if not pending_orders:
            answer = "There are **no pending orders** right now. All orders have been processed and dispatched!"
        else:
            total_pending_val = sum(o.final_amount for o in pending_orders)
            data_table = [
                {
                    "Order ID": f"ORD-{o.id:04d}",
                    "Status": o.status,
                    "Amount": f"₹{o.final_amount:,.2f}",
                    "Customer": o.customer_name or (o.user.name if o.user else "Guest"),
                    "Time": o.created_at.strftime("%Y-%m-%d %H:%M") if o.created_at else "N/A"
                }
                for o in pending_orders[:10]
            ]
            answer = (
                f"There are currently **{len(pending_orders)} pending/processing orders** totaling **₹{total_pending_val:,.2f}**:\n\n" +
                "\n".join([f"• **ORD-{o.id:04d}** [{o.status}]: ₹{o.final_amount:,.2f} — {o.customer_name or (o.user.name if o.user else 'Customer')}" for o in pending_orders[:5]])
            )

    # 2. PROFIT / THIS MONTH'S PROFIT
    elif re.search(r"\b(profit|margin|earnings|gross profit)\b", raw_query):
        category = "profit_analysis"
        # Determine time horizon
        is_today = "today" in raw_query
        start_period = today_start if is_today else month_start
        period_label = "today" if is_today else "this month"

        orders = db.query(models.Order).filter(
            models.Order.created_at >= start_period,
            models.Order.status != "Cancelled"
        ).all()

        total_rev = sum(o.final_amount for o in orders)
        order_ids = [o.id for o in orders]
        product_cost = 0.0

        if order_ids:
            cost_query = db.query(func.sum(models.OrderItem.quantity * models.OrderItem.cost_price))\
                .filter(models.OrderItem.order_id.in_(order_ids))\
                .scalar()
            product_cost = float(cost_query) if cost_query is not None else 0.0

        gross_profit = total_rev - product_cost
        margin_pct = (gross_profit / total_rev * 100.0) if total_rev > 0 else 0.0

        breakdown = {
            "Period": period_label.capitalize(),
            "Total Sales Revenue": f"₹{total_rev:,.2f}",
            "Cost of Goods Sold (COGS)": f"₹{product_cost:,.2f}",
            "Gross Profit": f"₹{gross_profit:,.2f}",
            "Gross Profit Margin": f"{margin_pct:.1f}%"
        }

        answer = (
            f"For **{period_label}**, your total gross profit is **₹{gross_profit:,.2f}** with a profit margin of **{margin_pct:.1f}%**.\n\n"
            f"• **Sales Revenue:** ₹{total_rev:,.2f}\n"
            f"• **Cost of Goods:** ₹{product_cost:,.2f}\n"
            f"• **Net Gross Profit:** ₹{gross_profit:,.2f}"
        )

    # 3. TOP SELLING PRODUCTS
    elif re.search(r"\b(top|best|most)\b.*\b(sell|selling|sold|popular)\b", raw_query) or \
         re.search(r"\b(sell|selling|sold)\b.*\b(most|highest|top)\b", raw_query) or \
         re.search(r"\bwhich product sold the most\b", raw_query):
        category = "top_selling"
        limit = 10 if "10" in raw_query else 5
        top_query = db.query(
            models.Product.name,
            models.Category.name,
            func.sum(models.OrderItem.quantity).label("units"),
            func.sum(models.OrderItem.quantity * models.OrderItem.price).label("revenue")
        ).join(models.Product, models.Product.id == models.OrderItem.product_id)\
         .outerjoin(models.Category, models.Category.id == models.Product.category_id)\
         .join(models.Order, models.Order.id == models.OrderItem.order_id)\
         .filter(models.Order.status != "Cancelled")\
         .group_by(models.Product.name, models.Category.name)\
         .order_by(desc("units"))\
         .limit(limit)\
         .all()

        if not top_query:
            answer = "Insufficient historical order data to determine top selling products."
        else:
            data_table = [
                {"Rank": f"#{idx+1}", "Product": row[0], "Category": row[1] or "General", "Units Sold": int(row[2]), "Revenue": f"₹{float(row[3]):,.2f}"}
                for idx, row in enumerate(top_query)
            ]
            answer = f"Here are the **Top {len(top_query)} best-selling products** by total volume sold:\n\n" + \
                     "\n".join([f"**{idx+1}. {r[0]}** — {r[2]} units sold (₹{r[3]:,.2f})" for idx, r in enumerate(top_query)])

    # 4. RESTOCKING / LOW STOCK PRODUCTS
    elif re.search(r"\b(restock|restocking|low stock|out of stock|reorder|shortage)\b", raw_query):
        category = "restock_alerts"
        low_stock_prods = db.query(models.Product)\
            .options(joinedload(models.Product.category))\
            .filter(
                models.Product.status == "active",
                models.Product.stock_quantity <= models.Product.minimum_stock
            )\
            .order_by(models.Product.stock_quantity.asc())\
            .limit(10)\
            .all()

        if not low_stock_prods:
            answer = "All products currently have stock levels above their configured minimum thresholds. No urgent restocking is required!"
        else:
            data_table = [
                {
                    "Product": p.name,
                    "Current Stock": f"{p.stock_quantity} {p.unit}",
                    "Min Threshold": f"{p.minimum_stock} {p.unit}",
                    "Status": "OUT OF STOCK" if p.stock_quantity == 0 else "LOW STOCK"
                }
                for p in low_stock_prods
            ]
            answer = (
                f"There are **{len(low_stock_prods)} products** that require restocking attention:\n\n" +
                "\n".join([f"• **{p.name}**: Current stock is **{p.stock_quantity} {p.unit}** (Min: {p.minimum_stock})" for p in low_stock_prods])
            )

    # 5. SLOW MOVING PRODUCTS
    elif re.search(r"\b(slow|stagnant|unsold|no sale|low sale)\b", raw_query):
        category = "slow_moving"
        thirty_days_ago = now - timedelta(days=30)
        # Query products with 0 or low sales
        all_active = db.query(models.Product).filter(models.Product.status == "active").all()
        slow_list = []
        for p in all_active:
            units = db.query(func.sum(models.OrderItem.quantity))\
                .join(models.Order, models.Order.id == models.OrderItem.order_id)\
                .filter(
                    models.OrderItem.product_id == p.id,
                    models.Order.created_at >= thirty_days_ago,
                    models.Order.status != "Cancelled"
                ).scalar() or 0
            if units <= 2 and p.stock_quantity > 0:
                cost = p.cost_price or (p.price * 0.75)
                slow_list.append((p, units, p.stock_quantity * cost))

        slow_list.sort(key=lambda x: x[2], reverse=True)
        top_slow = slow_list[:8]

        if not top_slow:
            answer = "No excessively slow-moving products identified in the past 30 days."
        else:
            data_table = [
                {"Product": p.name, "Stock": f"{p.stock_quantity} {p.unit}", "Sold in 30d": units, "Locked Value": f"₹{val:,.2f}"}
                for p, units, val in top_slow
            ]
            answer = (
                f"Found **{len(slow_list)} slow-moving products** with low sales velocity over the last 30 days:\n\n" +
                "\n".join([f"• **{p.name}** — Only {units} sold in 30 days (Current Stock: {p.stock_quantity} {p.unit}, Locked: ₹{val:,.2f})" for p, units, val in top_slow]) +
                "\n\n*Recommendation: Apply a 10-15% promotional discount or bundle into grocery combo packs.*"
            )

    # 6. TOTAL STOCK / INVENTORY VALUATION
    elif re.search(r"\b(how much stock|total stock|inventory value|stock valuation)\b", raw_query):
        category = "inventory_valuation"
        total_units = db.query(func.sum(models.Product.stock_quantity)).filter(models.Product.status == "active").scalar() or 0
        total_val = db.query(func.sum(models.Product.stock_quantity * models.Product.cost_price)).filter(models.Product.status == "active").scalar() or 0.0
        prod_count = db.query(models.Product).filter(models.Product.status == "active").count()

        breakdown = {
            "Total Active Products": prod_count,
            "Total Inventory Units": f"{total_units:,} units",
            "Total Valuation at Cost": f"₹{total_val:,.2f}"
        }

        answer = (
            f"The store currently holds **{total_units:,} total inventory units** across **{prod_count} active products**, "
            f"with a total purchase cost valuation of **₹{total_val:,.2f}**."
        )

    # 7. EXPIRING PRODUCTS
    elif re.search(r"\b(expir|expiry|expired|expiring)\b", raw_query):
        category = "expiry_alerts"
        today_str = now.date().isoformat()
        thirty_days_str = (now.date() + timedelta(days=30)).isoformat()

        expired = db.query(models.Product).filter(
            models.Product.expiry_date.isnot(None),
            models.Product.expiry_date != "",
            models.Product.expiry_date < today_str,
            models.Product.stock_quantity > 0
        ).all()

        expiring_soon = db.query(models.Product).filter(
            models.Product.expiry_date.isnot(None),
            models.Product.expiry_date != "",
            models.Product.expiry_date >= today_str,
            models.Product.expiry_date <= thirty_days_str,
            models.Product.stock_quantity > 0
        ).all()

        data_table = [
            {"Product": p.name, "Expiry Date": p.expiry_date, "Stock": f"{p.stock_quantity} {p.unit}", "Status": "EXPIRED" if p.expiry_date < today_str else "EXPIRING SOON"}
            for p in (expired + expiring_soon)[:10]
        ]

        answer = (
            f"**Expiry Status Report:**\n"
            f"• **Expired with Stock:** {len(expired)} products (must be removed from shelves immediately)\n"
            f"• **Expiring within 30 days:** {len(expiring_soon)} products\n\n" +
            ("\n".join([f"• **{p.name}** (Exp: {p.expiry_date}, Stock: {p.stock_quantity} {p.unit})" for p in expiring_soon[:5]]) if expiring_soon else "No products expiring in next 30 days.")
        )

    # 8. SUPPLIER PURCHASES
    elif re.search(r"\b(supplier|suppliers|vendor|vendors|purchase spend)\b", raw_query):
        category = "supplier_analytics"
        supp_purchases = db.query(
            models.Supplier.name,
            func.count(models.Purchase.id).label("po_count"),
            func.sum(models.Purchase.total_amount).label("total_spent")
        ).join(models.Purchase, models.Purchase.supplier_id == models.Supplier.id)\
         .filter(models.Purchase.status != "Cancelled")\
         .group_by(models.Supplier.name)\
         .order_by(desc("total_spent"))\
         .limit(5)\
         .all()

        if not supp_purchases:
            answer = "No completed purchase order records found with suppliers yet."
        else:
            data_table = [
                {"Supplier": s[0], "Purchase Orders": int(s[1]), "Total Purchases": f"₹{float(s[2]):,.2f}"}
                for s in supp_purchases
            ]
            top_supplier = supp_purchases[0]
            answer = (
                f"Your top supplier by purchase volume is **{top_supplier[0]}** with a total spend of **₹{top_supplier[2]:,.2f}** "
                f"across {top_supplier[1]} purchase orders.\n\n" +
                "\n".join([f"• **{s[0]}**: ₹{s[2]:,.2f} ({s[1]} POs)" for s in supp_purchases])
            )

    # 9. CATEGORY SALES
    elif re.search(r"\b(category|categories|department)\b.*\b(sale|sales|revenue|best)\b", raw_query):
        category = "category_sales"
        cat_sales = db.query(
            models.Category.name,
            func.sum(models.OrderItem.quantity * models.OrderItem.price).label("revenue"),
            func.sum(models.OrderItem.quantity).label("units")
        ).join(models.Product, models.Product.category_id == models.Category.id)\
         .join(models.OrderItem, models.OrderItem.product_id == models.Product.id)\
         .join(models.Order, models.Order.id == models.OrderItem.order_id)\
         .filter(models.Order.status != "Cancelled")\
         .group_by(models.Category.name)\
         .order_by(desc("revenue"))\
         .all()

        if not cat_sales:
            answer = "Insufficient category sales data available in the database."
        else:
            data_table = [
                {"Category": row[0], "Revenue": f"₹{float(row[1]):,.2f}", "Units Sold": int(row[2])}
                for row in cat_sales
            ]
            answer = f"The category with the highest sales is **{cat_sales[0][0]}** generating **₹{cat_sales[0][1]:,.2f}**.\n\n" + \
                     "\n".join([f"• **{c[0]}**: ₹{c[1]:,.2f} ({c[2]} units)" for c in cat_sales])

    # 10. TOP PROFITABLE PRODUCTS
    elif re.search(r"\b(profitable|profit margin|top profit)\b", raw_query):
        category = "top_profit"
        top_prof = db.query(
            models.Product.name,
            func.sum(models.OrderItem.quantity * (models.OrderItem.price - models.OrderItem.cost_price)).label("profit"),
            func.sum(models.OrderItem.quantity * models.OrderItem.price).label("revenue")
        ).join(models.Product, models.Product.id == models.OrderItem.product_id)\
         .join(models.Order, models.Order.id == models.OrderItem.order_id)\
         .filter(models.Order.status != "Cancelled")\
         .group_by(models.Product.name)\
         .order_by(desc("profit"))\
         .limit(10)\
         .all()

        if not top_prof:
            answer = "Insufficient sales data to calculate top profitable products."
        else:
            data_table = [
                {"Rank": f"#{idx+1}", "Product": r[0], "Gross Profit": f"₹{float(r[1]):,.2f}", "Revenue": f"₹{float(r[2]):,.2f}"}
                for idx, r in enumerate(top_prof)
            ]
            answer = f"Here are your **Top {len(top_prof)} most profitable products** based on gross profit generated:\n\n" + \
                     "\n".join([f"**{idx+1}. {r[0]}** — Gross Profit: **₹{r[1]:,.2f}** (Revenue: ₹{r[2]:,.2f})" for idx, r in enumerate(top_prof)])

    # FALLBACK / UNRECOGNIZED QUERY
    else:
        category = "unrecognized"
        confidence = 0.5
        answer = (
            f"I have reviewed your query: *\"{query_in.query}\"*. "
            "To give you the most accurate database calculation, please ask specific questions like:\n\n"
            "• *\"How much did we sell today?\"*\n"
            "• *\"What is this month's profit?\"*\n"
            "• *\"Which products need restocking?\"*\n"
            "• *\"Which products are slow moving?\"*\n"
            "• *\"Which category generated the highest sales?\"*\n"
            "• *\"How much stock do we have?\"*\n"
            "• *\"What are my top 10 profitable products?\"*"
        )

    return schemas.AIAssistantResponse(
        answer=answer,
        query_category=category,
        confidence=confidence,
        calculation_breakdown=breakdown,
        data_table=data_table,
        suggested_followups=followups
    )


# ==============================================================================
# 5. SMART INSIGHTS FOR DASHBOARD
# ==============================================================================
@router.get("/smart-insights", response_model=schemas.SmartInsightsResponse)
def get_smart_insights(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    """
    Computes key executive AI insights for the Admin Dashboard.
    """
    now = datetime.utcnow()
    thirty_days_ago = now - timedelta(days=30)
    seven_days_ago = now - timedelta(days=7)
    today_str = now.date().isoformat()
    thirty_days_str = (now.date() + timedelta(days=30)).isoformat()

    # 1. Top selling product
    top_sell = db.query(
        models.Product.id,
        models.Product.name,
        func.sum(models.OrderItem.quantity).label("units"),
        func.sum(models.OrderItem.quantity * models.OrderItem.price).label("revenue")
    ).join(models.Product, models.Product.id == models.OrderItem.product_id)\
     .join(models.Order, models.Order.id == models.OrderItem.order_id)\
     .filter(models.Order.created_at >= thirty_days_ago, models.Order.status != "Cancelled")\
     .group_by(models.Product.id, models.Product.name)\
     .order_by(desc("units"))\
     .first()

    top_selling_dict = None
    if top_sell:
        top_selling_dict = {
            "id": top_sell[0],
            "name": top_sell[1],
            "units_sold_30d": int(top_sell[2]),
            "revenue": float(top_sell[3])
        }

    # 2. Highest profit product
    top_prof = db.query(
        models.Product.id,
        models.Product.name,
        func.sum(models.OrderItem.quantity * (models.OrderItem.price - models.OrderItem.cost_price)).label("profit")
    ).join(models.Product, models.Product.id == models.OrderItem.product_id)\
     .join(models.Order, models.Order.id == models.OrderItem.order_id)\
     .filter(models.Order.status != "Cancelled")\
     .group_by(models.Product.id, models.Product.name)\
     .order_by(desc("profit"))\
     .first()

    highest_profit_dict = None
    if top_prof and top_prof[2] is not None:
        highest_profit_dict = {
            "id": top_prof[0],
            "name": top_prof[1],
            "profit": float(top_prof[2])
        }

    # 3. Restock required items (stock < minimum_stock)
    restock_prods = db.query(models.Product).filter(
        models.Product.status == "active",
        models.Product.stock_quantity <= models.Product.minimum_stock
    ).limit(5).all()

    restock_list = [
        {"id": p.id, "name": p.name, "stock": p.stock_quantity, "min_stock": p.minimum_stock, "unit": p.unit}
        for p in restock_prods
    ]

    # 4. Expiring soon
    expiring_prods = db.query(models.Product).filter(
        models.Product.expiry_date.isnot(None),
        models.Product.expiry_date != "",
        models.Product.expiry_date >= today_str,
        models.Product.expiry_date <= thirty_days_str,
        models.Product.stock_quantity > 0
    ).all()

    expiring_list = [
        {"id": p.id, "name": p.name, "expiry_date": p.expiry_date, "stock": p.stock_quantity}
        for p in expiring_prods[:5]
    ]

    # 5. Slow moving product (highest locked capital)
    all_prods = db.query(models.Product).filter(models.Product.status == "active", models.Product.stock_quantity > 0).all()
    slow_p = None
    max_stagnant_val = 0.0
    for p in all_prods:
        units = db.query(func.sum(models.OrderItem.quantity))\
            .join(models.Order, models.Order.id == models.OrderItem.order_id)\
            .filter(
                models.OrderItem.product_id == p.id,
                models.Order.created_at >= thirty_days_ago,
                models.Order.status != "Cancelled"
            ).scalar() or 0
        if units <= 1:
            val = p.stock_quantity * (p.cost_price or (p.price * 0.75))
            if val > max_stagnant_val:
                max_stagnant_val = val
                slow_p = p

    slow_dict = None
    if slow_p:
        slow_dict = {
            "id": slow_p.id,
            "name": slow_p.name,
            "stock": slow_p.stock_quantity,
            "unit": slow_p.unit,
            "locked_value": round(max_stagnant_val, 2)
        }

    # Summary insight string
    insights = []
    if top_selling_dict:
        insights.append(f"🔥 Top seller '{top_selling_dict['name']}' has moved {top_selling_dict['units_sold_30d']} units in 30 days.")
    if restock_list:
        insights.append(f"⚠️ {len(restock_list)} critical items need restocking immediately (e.g. {restock_list[0]['name']}).")
    if expiring_list:
        insights.append(f"⏰ {len(expiring_prods)} products are expiring within the next 30 days.")
    if slow_dict:
        insights.append(f"🐌 Slow-moving '{slow_dict['name']}' holds ₹{slow_dict['locked_value']:,.2f} in locked capital.")

    summary_text = " ".join(insights) if insights else "All store inventory parameters operating normally."

    return schemas.SmartInsightsResponse(
        top_selling_product=top_selling_dict,
        highest_growth_product=top_selling_dict,
        restock_required=restock_list,
        slow_moving_product=slow_dict,
        expiring_soon_count=len(expiring_prods),
        expiring_soon_products=expiring_list,
        highest_profit_product=highest_profit_dict,
        predicted_high_demand=restock_list,
        ai_insight_summary=summary_text
    )
