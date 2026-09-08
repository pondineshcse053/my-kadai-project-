from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime

from ..database import get_db
from ..models import (
    Branch, BranchInventory, Product, Order, OrderItem, 
    Purchase, PurchaseItem, User
)
from ..schemas import (
    BranchCreate, BranchUpdate, BranchResponse, 
    BranchMetricsResponse, BranchInventoryItem
)
from ..security import get_current_admin

router = APIRouter(prefix="/branches", tags=["Branch Management"])

@router.get("", response_model=List[BranchResponse])
def get_branches(
    status_filter: Optional[str] = Query(None, description="Filter by status (active/inactive)"),
    db: Session = Depends(get_db)
):
    query = db.query(Branch)
    if status_filter:
        query = query.filter(Branch.status == status_filter)
    
    branches = query.order_by(Branch.id.asc()).all()
    results = []
    for b in branches:
        # Calculate summary inventory metrics
        inv_stats = db.query(
            func.count(BranchInventory.id),
            func.sum(BranchInventory.stock_quantity)
        ).filter(BranchInventory.branch_id == b.id).first()
        
        prod_count = inv_stats[0] or 0
        stock_units = inv_stats[1] or 0

        # Calculate valuation
        val_subquery = db.query(
            func.sum(BranchInventory.stock_quantity * Product.cost_price)
        ).join(Product, BranchInventory.product_id == Product.id)\
         .filter(BranchInventory.branch_id == b.id).scalar() or 0.0

        b_dict = {
            "id": b.id,
            "name": b.name,
            "code": b.code,
            "manager_name": b.manager_name,
            "phone": b.phone,
            "address": b.address,
            "city": b.city,
            "pincode": b.pincode,
            "status": b.status,
            "created_at": b.created_at,
            "total_products_count": prod_count,
            "total_stock_units": stock_units,
            "stock_valuation": round(val_subquery, 2)
        }
        results.append(b_dict)

    return results

@router.post("", response_model=BranchResponse, status_code=status.HTTP_201_CREATED)
def create_branch(
    branch_in: BranchCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    # Check if branch code is unique
    existing = db.query(Branch).filter(func.lower(Branch.code) == branch_in.code.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Branch code '{branch_in.code}' already exists. Please choose a unique code."
        )

    new_branch = Branch(
        name=branch_in.name,
        code=branch_in.code.upper(),
        manager_name=branch_in.manager_name,
        phone=branch_in.phone,
        address=branch_in.address,
        city=branch_in.city,
        pincode=branch_in.pincode,
        status=branch_in.status
    )
    db.add(new_branch)
    db.commit()
    db.refresh(new_branch)

    # Initialize branch_inventory for all existing products with 0 stock
    products = db.query(Product).all()
    for p in products:
        b_inv = BranchInventory(
            branch_id=new_branch.id,
            product_id=p.id,
            stock_quantity=0,
            minimum_stock=p.minimum_stock or 10
        )
        db.add(b_inv)
    db.commit()

    return {
        "id": new_branch.id,
        "name": new_branch.name,
        "code": new_branch.code,
        "manager_name": new_branch.manager_name,
        "phone": new_branch.phone,
        "address": new_branch.address,
        "city": new_branch.city,
        "pincode": new_branch.pincode,
        "status": new_branch.status,
        "created_at": new_branch.created_at,
        "total_products_count": len(products),
        "total_stock_units": 0,
        "stock_valuation": 0.0
    }

@router.get("/{id}", response_model=BranchResponse)
def get_branch_details(
    id: int,
    db: Session = Depends(get_db)
):
    b = db.query(Branch).filter(Branch.id == id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")

    inv_stats = db.query(
        func.count(BranchInventory.id),
        func.sum(BranchInventory.stock_quantity)
    ).filter(BranchInventory.branch_id == b.id).first()

    val_subquery = db.query(
        func.sum(BranchInventory.stock_quantity * Product.cost_price)
    ).join(Product, BranchInventory.product_id == Product.id)\
     .filter(BranchInventory.branch_id == b.id).scalar() or 0.0

    return {
        "id": b.id,
        "name": b.name,
        "code": b.code,
        "manager_name": b.manager_name,
        "phone": b.phone,
        "address": b.address,
        "city": b.city,
        "pincode": b.pincode,
        "status": b.status,
        "created_at": b.created_at,
        "total_products_count": inv_stats[0] or 0,
        "total_stock_units": inv_stats[1] or 0,
        "stock_valuation": round(val_subquery, 2)
    }

@router.put("/{id}", response_model=BranchResponse)
def update_branch(
    id: int,
    branch_in: BranchUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    b = db.query(Branch).filter(Branch.id == id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")

    if branch_in.code and branch_in.code.upper() != b.code:
        existing = db.query(Branch).filter(
            func.lower(Branch.code) == branch_in.code.lower(),
            Branch.id != id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Branch code '{branch_in.code}' already in use."
            )
        b.code = branch_in.code.upper()

    if branch_in.name is not None:
        b.name = branch_in.name
    if branch_in.manager_name is not None:
        b.manager_name = branch_in.manager_name
    if branch_in.phone is not None:
        b.phone = branch_in.phone
    if branch_in.address is not None:
        b.address = branch_in.address
    if branch_in.city is not None:
        b.city = branch_in.city
    if branch_in.pincode is not None:
        b.pincode = branch_in.pincode
    if branch_in.status is not None:
        b.status = branch_in.status

    db.commit()
    db.refresh(b)

    return get_branch_details(b.id, db)

@router.delete("/{id}", status_code=status.HTTP_200_OK)
def delete_branch(
    id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    b = db.query(Branch).filter(Branch.id == id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")

    if b.code == "MAIN" or id == 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The Main Branch cannot be deleted. You may edit its details instead."
        )

    # Soft delete / set inactive
    b.status = "inactive"
    db.commit()
    return {"message": f"Branch '{b.name}' ({b.code}) has been deactivated successfully."}

@router.get("/{id}/metrics", response_model=BranchMetricsResponse)
def get_branch_metrics(
    id: int,
    db: Session = Depends(get_db)
):
    b = db.query(Branch).filter(Branch.id == id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")

    # 1. Total Sales for this branch
    orders_query = db.query(Order).filter(
        Order.branch_id == id,
        Order.status != "Cancelled"
    )
    sales_total = orders_query.with_entities(func.sum(Order.final_amount)).scalar() or 0.0
    orders_count = orders_query.count()

    # 2. Total Purchases for this branch
    purchases_query = db.query(Purchase).filter(
        Purchase.branch_id == id,
        Purchase.status != "Cancelled"
    )
    purchases_total = purchases_query.with_entities(func.sum(Purchase.total_amount)).scalar() or 0.0

    # 3. Profit & COGS
    cogs_total = db.query(
        func.sum(OrderItem.quantity * OrderItem.cost_price)
    ).join(Order, OrderItem.order_id == Order.id)\
     .filter(Order.branch_id == id, Order.status != "Cancelled").scalar() or 0.0

    gross_profit = sales_total - cogs_total
    profit_margin = round((gross_profit / sales_total * 100), 2) if sales_total > 0 else 0.0

    # 4. Total Stock & Valuation
    inv_data = db.query(
        func.sum(BranchInventory.stock_quantity),
        func.sum(BranchInventory.stock_quantity * Product.cost_price)
    ).join(Product, BranchInventory.product_id == Product.id)\
     .filter(BranchInventory.branch_id == id).first()

    stock_units = inv_data[0] or 0
    inv_val = inv_data[1] or 0.0

    # 5. Low stock count in this branch
    low_stock_count = db.query(BranchInventory).filter(
        BranchInventory.branch_id == id,
        BranchInventory.stock_quantity <= BranchInventory.minimum_stock
    ).count()

    # 6. Customers served
    customers_count = db.query(func.count(func.distinct(Order.customer_phone)))\
        .filter(Order.branch_id == id).scalar() or orders_count

    # 7. Top selling products in this branch
    top_items = db.query(
        Product.name,
        func.sum(OrderItem.quantity).label("units_sold"),
        func.sum(OrderItem.quantity * OrderItem.price).label("revenue")
    ).join(OrderItem, OrderItem.product_id == Product.id)\
     .join(Order, OrderItem.order_id == Order.id)\
     .filter(Order.branch_id == id, Order.status != "Cancelled")\
     .group_by(Product.id)\
     .order_by(func.sum(OrderItem.quantity).desc())\
     .limit(5).all()

    top_prods_list = [
        {"name": row[0], "units_sold": int(row[1]), "revenue": round(float(row[2]), 2)}
        for row in top_items
    ]

    return {
        "branch_id": b.id,
        "branch_name": b.name,
        "branch_code": b.code,
        "total_sales": round(sales_total, 2),
        "total_purchases": round(purchases_total, 2),
        "total_profit": round(gross_profit, 2),
        "profit_margin": profit_margin,
        "total_stock_units": stock_units,
        "inventory_value": round(inv_val, 2),
        "total_orders_count": orders_count,
        "total_customers_served": customers_count,
        "top_selling_products": top_prods_list,
        "low_stock_count": low_stock_count
    }

@router.get("/{id}/inventory", response_model=List[BranchInventoryItem])
def get_branch_inventory(
    id: int,
    db: Session = Depends(get_db)
):
    b = db.query(Branch).filter(Branch.id == id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")

    items = db.query(BranchInventory, Product)\
              .join(Product, BranchInventory.product_id == Product.id)\
              .filter(BranchInventory.branch_id == id)\
              .order_by(Product.name.asc()).all()

    results = []
    for inv, prod in items:
        results.append({
            "product_id": prod.id,
            "product_name": prod.name,
            "category_name": prod.category.name if prod.category else "Uncategorized",
            "unit": prod.unit,
            "price": prod.discount_price or prod.price,
            "cost_price": prod.cost_price or 0.0,
            "stock_quantity": inv.stock_quantity,
            "minimum_stock": inv.minimum_stock
        })
    return results

@router.put("/{id}/inventory/{product_id}")
def update_branch_product_stock(
    id: int,
    product_id: int,
    stock_quantity: int = Query(..., ge=0),
    minimum_stock: Optional[int] = Query(None, ge=0),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    b_inv = db.query(BranchInventory).filter(
        BranchInventory.branch_id == id,
        BranchInventory.product_id == product_id
    ).first()

    if not b_inv:
        b_inv = BranchInventory(
            branch_id=id,
            product_id=product_id,
            stock_quantity=stock_quantity,
            minimum_stock=minimum_stock or 10
        )
        db.add(b_inv)
    else:
        b_inv.stock_quantity = stock_quantity
        if minimum_stock is not None:
            b_inv.minimum_stock = minimum_stock

    db.commit()
    return {"message": "Branch inventory updated successfully."}
