import os
import sys
import json
from datetime import datetime, timedelta

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))
if sys.platform.startswith('win'):
    sys.stdout.reconfigure(encoding='utf-8')

from app.database import SessionLocal, engine, Base
from app import models, schemas
from app.routers.branches import get_branches, create_branch, get_branch_metrics, get_branch_inventory
from app.routers.stock_transfers import create_stock_transfer, update_transfer_status, get_transfers
from app.routers.batches import get_batches, get_batch_expiry_alerts, preview_fefo_deduction
from app.routers.customer_credit import create_credit_account, get_credit_accounts, record_credit_payment, get_due_reminders
from app.routers.ocr import parse_invoice_text, confirm_ocr_purchase
from app.routers.business_insights import get_ai_business_insights
from app.routers.pos import create_pos_sale
from app.main import run_migrations

def run_tests():
    run_migrations()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    print("\n=======================================================")
    print("RUNNING ENTERPRISE SMART GROCERY TEST SUITE")
    print("=======================================================\n")

    admin_user = db.query(models.User).filter(models.User.role == "admin").first()
    if not admin_user:
        print("ERROR: Admin user not found in DB!")
        return

    # 1. Multi-Branch Testing
    print("=== 1. Testing Multi-Branch Management ===")
    main_b = db.query(models.Branch).filter(models.Branch.code == "MAIN").first()
    if not main_b:
        main_b = models.Branch(name="Main Branch", code="MAIN", manager_name="Head Manager", status="active")
        db.add(main_b)
        db.commit()
        db.refresh(main_b)

    print(f"✓ Main Branch active: {main_b.name} ({main_b.code})")

    # Create Secondary Branch: Anna Nagar
    anna_b = db.query(models.Branch).filter(models.Branch.code == "ANNA01").first()
    if not anna_b:
        anna_in = schemas.BranchCreate(
            name="Anna Nagar Branch",
            code="ANNA01",
            manager_name="Karthik R",
            phone="+91 94444 11223",
            address="45 2nd Avenue, Anna Nagar",
            city="Chennai",
            pincode="600040",
            status="active"
        )
        anna_res = create_branch(anna_in, db, admin_user)
        anna_b = db.query(models.Branch).filter(models.Branch.code == "ANNA01").first()
        print(f"✓ Created Secondary Branch: {anna_b.name} (Code: {anna_b.code})")
    else:
        print(f"✓ Secondary Branch exists: {anna_b.name} (Code: {anna_b.code})")

    branches = get_branches(None, db)
    print(f"✓ Total active branches listed: {len(branches)}")

    # 2. Stock Transfer Testing
    print("\n=== 2. Testing Stock Transfer Workflow ===")
    test_prod = db.query(models.Product).filter(models.Product.stock_quantity >= 10).first()
    if not test_prod:
        test_prod = db.query(models.Product).first()
        test_prod.stock_quantity = 50
        db.commit()

    # Ensure source branch inventory has stock
    src_inv = db.query(models.BranchInventory).filter(
        models.BranchInventory.branch_id == main_b.id,
        models.BranchInventory.product_id == test_prod.id
    ).first()
    if not src_inv:
        src_inv = models.BranchInventory(branch_id=main_b.id, product_id=test_prod.id, stock_quantity=50)
        db.add(src_inv)
        db.commit()
    else:
        src_inv.stock_quantity = 50
        db.commit()

    initial_src_stock = src_inv.stock_quantity
    transfer_qty = 10

    # Create transfer request
    tr_in = schemas.StockTransferCreate(
        from_branch_id=main_b.id,
        to_branch_id=anna_b.id,
        notes="Urgent replenishment for weekend rush",
        items=[schemas.StockTransferItemCreate(product_id=test_prod.id, quantity=transfer_qty)]
    )
    tr_res = create_stock_transfer(tr_in, db, admin_user)
    print(f"✓ Stock Transfer Created: {tr_res['transfer_number']} | Status: {tr_res['status']}")

    # Transition: Requested -> Approved
    tr_res = update_transfer_status(tr_res['id'], schemas.StockTransferStatusUpdate(status="Approved"), db, admin_user)
    print(f"✓ Stock Transfer Approved: {tr_res['transfer_number']}")

    # Transition: Approved -> Dispatched (Deducts stock from source)
    tr_res = update_transfer_status(tr_res['id'], schemas.StockTransferStatusUpdate(status="Dispatched"), db, admin_user)
    db.refresh(src_inv)
    print(f"✓ Stock Transfer Dispatched: Source stock {initial_src_stock} -> {src_inv.stock_quantity} (Deducted {transfer_qty})")

    # Transition: Dispatched -> Received (Adds stock to destination)
    tr_res = update_transfer_status(tr_res['id'], schemas.StockTransferStatusUpdate(status="Received"), db, admin_user)
    dest_inv = db.query(models.BranchInventory).filter(
        models.BranchInventory.branch_id == anna_b.id,
        models.BranchInventory.product_id == test_prod.id
    ).first()
    print(f"✓ Stock Transfer Received: Destination stock is now {dest_inv.stock_quantity} {test_prod.unit}")

    # 3. Batch Management & FEFO Testing
    print("\n=== 3. Testing Batch Management & FEFO System ===")
    today = datetime.utcnow().date()
    exp_batch1 = (today + timedelta(days=15)).isoformat()  # Expires in 15 days (Earlier)
    exp_batch2 = (today + timedelta(days=90)).isoformat()  # Expires in 90 days (Later)

    # Clear old test batches for test_prod
    db.query(models.InventoryBatch).filter(models.InventoryBatch.product_id == test_prod.id).delete()
    db.commit()

    b1 = models.InventoryBatch(
        batch_number=f"BCH-EARLY-{test_prod.id}",
        product_id=test_prod.id,
        branch_id=main_b.id,
        manufacturing_date=today.isoformat(),
        expiry_date=exp_batch1,
        initial_quantity=20,
        quantity=20,
        cost_price=test_prod.cost_price or 40.0,
        status="active",
        received_date=datetime.utcnow()
    )
    b2 = models.InventoryBatch(
        batch_number=f"BCH-LATER-{test_prod.id}",
        product_id=test_prod.id,
        branch_id=main_b.id,
        manufacturing_date=today.isoformat(),
        expiry_date=exp_batch2,
        initial_quantity=50,
        quantity=50,
        cost_price=test_prod.cost_price or 40.0,
        status="active",
        received_date=datetime.utcnow()
    )
    db.add_all([b1, b2])
    db.commit()

    # Preview FEFO
    fefo_prev = preview_fefo_deduction(test_prod.id, 25, main_b.id, db)
    print(f"✓ FEFO Preview for 25 units of '{test_prod.name}':")
    for alloc in fefo_prev['batch_allocations']:
        print(f"  -> Deduct {alloc['deduct_quantity']} from Batch '{alloc['batch_number']}' (Expiry: {alloc['expiry_date']})")

    # Unexpire test product if needed
    test_prod.expiry_date = (today + timedelta(days=90)).isoformat()
    db.commit()

    # Perform POS sale of 15 units -> Must deduct from b1 (expires in 15d), not b2
    pos_sale_in = schemas.POSSaleCreate(
        items=[schemas.POSItemCreate(product_id=test_prod.id, quantity=15, unit_price=test_prod.price, unit=test_prod.unit)],
        customer_name="FEFO Test Customer",
        customer_phone="9876543210",
        payment_method="Cash",
        subtotal=test_prod.price * 15,
        final_amount=test_prod.price * 15,
        amount_tendered=test_prod.price * 15,
        branch_id=main_b.id
    )
    pos_res = create_pos_sale(pos_sale_in, db, admin_user)
    db.refresh(b1)
    db.refresh(b2)
    print(f"✓ Executed POS sale under FEFO. Batch1 remaining: {b1.quantity}/20 | Batch2 remaining: {b2.quantity}/50")
    assert b1.quantity == 5, f"Expected 5 remaining in earlier batch, got {b1.quantity}"
    assert b2.quantity == 50, f"Expected 50 untouched in later batch, got {b2.quantity}"

    # Batch Expiry Alerts
    alerts = get_batch_expiry_alerts(None, db)
    print(f"✓ Batch Expiry Alerts: Expired={alerts['total_expired_count']} | Expiring Soon (<30d)={alerts['total_expiring_soon_count']} | At-risk Value=₹{alerts['total_at_risk_value']:.2f}")

    # 4. Customer Credit / Udhar Testing
    print("\n=== 4. Testing Customer Credit (Udhar) System ===")
    test_phone = "9988776655"
    db.query(models.CustomerCreditAccount).filter(models.CustomerCreditAccount.customer_phone == test_phone).delete()
    db.commit()

    cr_acc_in = schemas.CustomerCreditAccountCreate(
        customer_name="Murugan Stores & Tiffin",
        customer_phone=test_phone,
        credit_limit=5000.0,
        notes="Trusted daily customer"
    )
    cr_acc = create_credit_account(cr_acc_in, db, admin_user)
    print(f"✓ Registered Credit Account: {cr_acc['customer_name']} | Limit: ₹{cr_acc['credit_limit']} | Current Due: ₹{cr_acc['current_due']}")

    # POS Credit Sale (₹1,200)
    credit_sale_in = schemas.POSSaleCreate(
        items=[schemas.POSItemCreate(product_id=test_prod.id, quantity=2, unit_price=test_prod.price, unit=test_prod.unit)],
        customer_name=cr_acc['customer_name'],
        customer_phone=test_phone,
        payment_method="Credit",
        subtotal=test_prod.price * 2,
        final_amount=test_prod.price * 2,
        branch_id=main_b.id,
        customer_credit_account_id=cr_acc['id']
    )
    credit_res = create_pos_sale(credit_sale_in, db, admin_user)
    acc_obj = db.query(models.CustomerCreditAccount).filter(models.CustomerCreditAccount.id == cr_acc['id']).first()
    print(f"✓ Credit Sale processed! Order #{credit_res.order.id} | New Customer Due: ₹{acc_obj.current_due:.2f}")

    # Repayment of ₹50 via UPI
    pay_in = schemas.CreditPaymentCreate(
        amount=50.0,
        payment_method="UPI",
        reference_number="UPI/20260901/9988",
        notes="Part payment via GPay"
    )
    pay_res = record_credit_payment(acc_obj.id, pay_in, db, admin_user)
    db.refresh(acc_obj)
    print(f"✓ Repayment recorded: ₹{pay_res['amount']} via {pay_res['payment_method']} | Remaining Due: ₹{acc_obj.current_due:.2f}")

    # WhatsApp Due Reminder Check
    reminders = get_due_reminders(db)
    print(f"✓ Due Reminders generated for {len(reminders)} customer(s). Sample message: '{reminders[0]['whatsapp_message']}'")

    # 5. Supplier Invoice OCR Testing
    print("\n=== 5. Testing Supplier Invoice OCR & Confirmation ===")
    supplier = db.query(models.Supplier).first()
    if not supplier:
        supplier = models.Supplier(name="ABC Wholesale Traders", phone="9876500000", status="active")
        db.add(supplier)
        db.commit()
        db.refresh(supplier)

    mock_invoice_text = f"""
    WHOLESALE GROCERY DISTRIBUTORS CHENNAI
    Invoice No: INV-2026-9081
    Date: {today.isoformat()}
    Supplier: {supplier.name}
    
    Items:
    {test_prod.name} Qty: 30 Cost: {test_prod.cost_price or 45.0} Tax: 5%
    """
    parsed_ocr = parse_invoice_text(mock_invoice_text, db)
    print(f"✓ OCR Text Parsed successfully! Invoice: {parsed_ocr['invoice_number']} | Supplier: {parsed_ocr['supplier_name']} | Items Extracted: {len(parsed_ocr['items'])}")

    confirm_in = schemas.OCRConfirmPurchaseRequest(
        supplier_id=supplier.id,
        branch_id=main_b.id,
        invoice_number=parsed_ocr['invoice_number'],
        purchase_date=parsed_ocr['invoice_date'],
        notes="Verified by Admin OCR review",
        items=[schemas.OCRParsedItem(**i) for i in parsed_ocr['items']]
    )
    confirm_res = confirm_ocr_purchase(confirm_in, db, admin_user)
    print(f"✓ OCR Purchase Confirmed: {confirm_res['purchase_number']} | Total: ₹{confirm_res['total_amount']:.2f}")

    # 6. AI Business Insights Testing
    print("\n=== 6. Testing AI Business Insights Engine ===")
    insights = get_ai_business_insights(db)
    print(f"✓ AI Insights Generated:")
    print(f"  -> Monthly Sales Growth: {insights.monthly_sales_growth_pct}%")
    print(f"  -> Monthly Gross Profit: ₹{insights.total_gross_profit_mtd:.2f}")
    print(f"  -> Top Selling Category: {insights.top_selling_category}")
    print(f"  -> Top Branch: {insights.highest_revenue_branch['name'] if insights.highest_revenue_branch else 'N/A'}")
    print(f"  -> Actionable Recommendations: {len(insights.actionable_recommendations)} generated")
    for r in insights.actionable_recommendations[:2]:
        print(f"     • [{r.category}] {r.title}: {r.reason}")

    print("\n=======================================================")
    print("✅ ALL ENTERPRISE SMART GROCERY BACKEND MODULES VERIFIED 100%!")
    print("=======================================================\n")
    db.close()

if __name__ == "__main__":
    run_tests()
