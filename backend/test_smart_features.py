import os
import sys
from datetime import datetime, timedelta

if sys.stdout.encoding != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')

def test_smart_grocery_features():
    from fastapi import HTTPException
    from app.database import SessionLocal
    from app import models, security
    from app.routers import pos, analytics, dashboard
    from app import schemas

    db = SessionLocal()
    try:
        print("=== 1. Checking Admin and Products in DB ===")
        admin = db.query(models.User).filter(models.User.role == "admin").first()
        assert admin is not None, "Admin user must exist"
        print(f"Admin found: {admin.name} ({admin.email})")

        today_str = datetime.utcnow().date().isoformat()
        unexpired_product = db.query(models.Product).filter(
            models.Product.status == "active",
            models.Product.stock_quantity > 5,
            (models.Product.expiry_date.is_(None)) | (models.Product.expiry_date >= today_str)
        ).first()
        
        expired_product = db.query(models.Product).filter(
            models.Product.status == "active",
            models.Product.expiry_date.isnot(None),
            models.Product.expiry_date < today_str
        ).first()

        assert unexpired_product is not None, "Active unexpired product must exist"
        product = unexpired_product
        initial_stock = product.stock_quantity
        print(f"Test Product (Unexpired): '{product.name}' | Current Stock: {initial_stock} {product.unit} | Price: ₹{product.price} | Expiry: {product.expiry_date}")

        if expired_product:
            print(f"\nVerifying Expired Product Rejection with '{expired_product.name}' (Expired: {expired_product.expiry_date})...")
            try:
                pos.create_pos_sale(
                    sale_in=schemas.POSSaleCreate(
                        items=[schemas.POSItemCreate(product_id=expired_product.id, quantity=1, unit_price=expired_product.price, unit=expired_product.unit)],
                        final_amount=expired_product.price,
                        subtotal=expired_product.price
                    ),
                    db=db,
                    current_user=admin
                )
                assert False, "Should have rejected expired product sale"
            except HTTPException as ex:
                print(f"✓ Correctly rejected expired product sale: {ex.detail}")

        print("\n=== 2. Testing POS Sale Execution & Stock Deduction ===")
        sale_payload = schemas.POSSaleCreate(
            items=[
                schemas.POSItemCreate(
                    product_id=product.id,
                    quantity=2,
                    unit_price=product.price,
                    cost_price=product.cost_price or 0.0,
                    unit=product.unit
                )
            ],
            customer_name="Ravi Kumar (POS Test)",
            customer_phone="9876500000",
            payment_method="UPI",
            subtotal=product.price * 2,
            discount_amount=0.0,
            tax_amount=0.0,
            delivery_charge=0.0,
            final_amount=product.price * 2,
            amount_tendered=product.price * 2,
            change_amount=0.0,
            notes="POS counter test"
        )

        pos_resp = pos.create_pos_sale(sale_in=sale_payload, db=db, current_user=admin)
        print(f"✓ POS Sale created! Order ID: {pos_resp.order.id} | Invoice: {pos_resp.invoice_number} | Amount: ₹{pos_resp.order.final_amount}")
        
        # Verify stock was deducted
        db.refresh(product)
        print(f"✓ Product Stock updated: {initial_stock} -> {product.stock_quantity} (Deducted 2)")
        assert product.stock_quantity == initial_stock - 2, "Stock must decrease by sale quantity"

        # Verify stock movement
        movement = db.query(models.StockMovement).filter(models.StockMovement.reference_number == pos_resp.invoice_number).first()
        assert movement is not None, "StockMovement record must be created"
        print(f"✓ StockMovement logged: {movement.movement_type} of {movement.quantity} {product.unit} | Reason: {movement.reason}")

        print("\n=== 3. Testing AI Sales Prediction ===")
        pred_resp = analytics.get_sales_prediction(db=db, current_user=admin)
        print(f"✓ Sales Predictions generated for {pred_resp.total_analyzed} products. High demand count: {pred_resp.high_demand_count}")
        if pred_resp.predictions:
            sample = pred_resp.predictions[0]
            print(f"  Sample Prediction -> '{sample.product_name}': Current Stock={sample.current_stock}, Predicted 7D Demand={sample.predicted_7d_demand}, Trend={sample.demand_trend}, Confidence={sample.confidence_score}")

        print("\n=== 4. Testing Smart Restock Recommendation ===")
        restock_resp = analytics.get_smart_restock_recommendations(db=db, current_user=admin)
        print(f"✓ Restock Recommendations: 🔴 Order Now={restock_resp.order_now_count} | 🟠 Order Soon={restock_resp.order_soon_count} | 🟢 Stock Sufficient={restock_resp.stock_sufficient_count} | Est Cost=₹{restock_resp.total_estimated_cost:,.2f}")
        if restock_resp.items:
            sample_r = restock_resp.items[0]
            print(f"  Sample Restock -> '{sample_r.product_name}': Stock={sample_r.current_stock}, Avg Daily Sales={sample_r.average_daily_sales}, Days of Stock={sample_r.estimated_days_of_stock}, Recommendation={sample_r.recommendation_label}, Suggested Qty={sample_r.recommended_order_quantity}")

        print("\n=== 5. Testing Slow-Moving Product Analysis ===")
        slow_resp = analytics.get_slow_moving_products(days=30, db=db, current_user=admin)
        print(f"✓ Slow Moving Analysis (30 Days): Slow Moving Count={slow_resp.slow_moving_count}, No Sales Count={slow_resp.no_sales_count}, Stagnant Value=₹{slow_resp.total_stagnant_stock_value:,.2f}")
        if slow_resp.products:
            sample_s = slow_resp.products[0]
            print(f"  Sample Analysis -> '{sample_s.product_name}': Status={sample_s.status}, Sold in 30d={sample_s.units_sold_in_period}, Locked Value=₹{sample_s.stock_value:,.2f}, Action={sample_s.recommended_action}")

        print("\n=== 6. Testing AI Admin Assistant with Real DB Queries ===")
        test_queries = [
            "How much did we sell today?",
            "What is this month's profit?",
            "Which products need restocking?",
            "Which products are slow moving?",
            "How much stock do we have?",
            "What are my top 10 profitable products?"
        ]
        for q in test_queries:
            ai_resp = analytics.query_ai_assistant(query_in=schemas.AIAssistantQuery(query=q), db=db, current_user=admin)
            print(f"\n[Q: '{q}']\n[Category: {ai_resp.query_category}] -> Answer: {ai_resp.answer.splitlines()[0]}")

        print("\n=== 7. Testing Detailed Profit & Loss (POS + Online) ===")
        pl_resp = dashboard.get_profit_loss_summary(db=db, current_user=admin)
        print(f"✓ Profit & Loss: Total Revenue=₹{pl_resp.sales_revenue:,.2f} (POS=₹{pl_resp.pos_sales:,.2f} | Online=₹{pl_resp.online_sales:,.2f}), COGS=₹{pl_resp.product_cost:,.2f}, Gross Profit=₹{pl_resp.gross_profit:,.2f} ({pl_resp.profit_margin_percent}%)")

        print("\n=== 8. Testing Smart Insights for Admin Dashboard ===")
        insights_resp = analytics.get_smart_insights(db=db, current_user=admin)
        print(f"✓ AI Insights: {insights_resp.ai_insight_summary}")

        print("\nALL BACKEND ADVANCED SMART FEATURES VERIFIED SUCCESSFULLY!")

    except Exception as e:
        db.rollback()
        print(f"\n❌ Error during verification: {e}")
        import traceback
        traceback.print_exc()
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    test_smart_grocery_features()
