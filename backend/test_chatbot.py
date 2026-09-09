import os
import sys

if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass
from app.database import get_db
from app import models, schemas, security
from app.routers import chatbot, analytics
from starlette.requests import Request

def build_mock_request(token=None):
    headers = []
    if token:
        headers.append((b"authorization", f"Bearer {token}".encode("utf-8")))
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/chat",
        "headers": headers
    }
    return Request(scope)

def run_tests():
    db = next(get_db())
    print("=== 1. Testing Chatbot Backend & Live DB Integration ===")

    # Check products in DB
    prod_count = db.query(models.Product).count()
    print(f"Products in DB: {prod_count}")
    assert prod_count > 0, "Database must have products"

    print("\n=== 2. Testing Customer Questions in English & Tanglish ===")

    # Test 1: "Rice price enna?"
    req = build_mock_request()
    chat_in = chatbot.ChatRequest(message="Rice price enna?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: 'Rice price enna?'] -> Reply: {res.reply[:120]}...")
    assert len(res.products) > 0, "Expected products returned"
    assert "₹" in res.reply, "Expected price in reply"
    print(f"✓ Found {len(res.products)} product matches. Top: {res.products[0].name}")

    # Test 2: "sakkarai price enna?"
    chat_in = chatbot.ChatRequest(message="sakkarai price enna?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: 'sakkarai price enna?'] -> Reply: {res.reply[:120]}...")
    assert len(res.products) > 0
    print(f"✓ Found {len(res.products)} sugar/sweet products")

    # Test 3: "milk available ah?"
    chat_in = chatbot.ChatRequest(message="milk available ah?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: 'milk available ah?'] -> Reply: {res.reply[:120]}...")
    assert len(res.products) > 0
    print(f"✓ Found {len(res.products)} dairy/milk products")

    # Test 4: "Show products under 100 rupees"
    chat_in = chatbot.ChatRequest(message="Show products under 100 rupees")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: 'Show products under 100 rupees'] -> Found {len(res.products)} products")
    for p in res.products:
        assert p.price <= 100.0, f"Product price {p.price} is > 100"
    print("✓ All returned products are <= ₹100")

    # Test 5: "Delivery charge evlo?"
    chat_in = chatbot.ChatRequest(message="Delivery charge evlo?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: 'Delivery charge evlo?'] -> Reply: {res.reply}")
    assert "டெலிவரி" in res.reply or "delivery" in res.reply.lower()
    print("✓ Delivery charge inquiry succeeded")

    # Test 6: "What are today's offers?"
    chat_in = chatbot.ChatRequest(message="What are today's offers?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: \"What are today's offers?\"] -> Reply: {res.reply[:120]}...")
    assert "offers" in res.reply.lower() or "சலுகைகள்" in res.reply
    print("✓ Offers inquiry succeeded")

    # Test 7: Pure Tamil script: "அரிசி விலை என்ன?"
    chat_in = chatbot.ChatRequest(message="அரிசி விலை என்ன?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Tamil Q: 'அரிசி விலை என்ன?'] -> Found {len(res.products)} products")
    assert len(res.products) > 0, "Expected products for Tamil query"
    assert "₹" in res.reply and "விலை" in res.reply
    print("✓ Pure Tamil script query succeeded")

    # Test 8: English availability: "Do you have milk?"
    chat_in = chatbot.ChatRequest(message="Do you have milk?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[English Q: 'Do you have milk?'] -> Reply: {res.reply[:120]}...")
    assert "stock" in res.reply.lower() or "in stock" in res.reply.lower()
    print("✓ English product availability check succeeded")

    # Test 9: Tanglish availability: "Milk stock la irukka?"
    chat_in = chatbot.ChatRequest(message="Milk stock la irukka?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Tanglish Q: 'Milk stock la irukka?'] -> Reply: {res.reply[:120]}...")
    assert len(res.products) > 0
    print("✓ Tanglish product stock check succeeded")

    # Test 10: Delivery areas inquiry: "Where do you deliver?"
    chat_in = chatbot.ChatRequest(message="Where do you deliver?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: 'Where do you deliver?'] -> Reply: {res.reply[:120]}...")
    assert "avinashipalayam" in res.reply.lower() or "delivery" in res.reply.lower()
    print("✓ Delivery areas inquiry succeeded")

    # Test 11: Cancellation policy: "Can I cancel my order?"
    chat_in = chatbot.ChatRequest(message="Can I cancel my order?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: 'Can I cancel my order?'] -> Reply: {res.reply[:120]}...")
    assert "cancel" in res.reply.lower() or "refund" in res.reply.lower()
    print("✓ Cancellation policy inquiry succeeded")

    # Test 12: Unavailable product fallback rule: "Do you sell laptops?"
    chat_in = chatbot.ChatRequest(message="Do you sell laptops?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Fallback Q: 'Do you sell laptops?'] -> Reply: {res.reply[:120]}...")
    assert "information is currently not available" in res.reply.lower() or "மன்னிக்கவும்" in res.reply
    print("✓ Unavailable product fallback rule verified")

    # Test 13: Recipe Assistant Engine: "Sambar recipe eppadi seiyanum?"
    chat_in = chatbot.ChatRequest(message="Sambar recipe eppadi seiyanum?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Recipe Q: 'Sambar recipe eppadi seiyanum?'] -> Recipe: {res.recipe.recipe_name if res.recipe else 'None'}")
    assert res.recipe is not None, "Expected structured recipe in response"
    assert len(res.recipe.ingredients) >= 3, "Expected at least 3 recipe ingredients"
    assert res.recipe.total_cost > 0, "Expected non-zero recipe cost"
    assert res.recipe.available_items_count > 0, "Expected available items in store"
    print(f"✓ Recipe Assistant verified: {res.recipe.recipe_name} with {len(res.recipe.ingredients)} ingredients, total ₹{res.recipe.total_cost}")

    # Test 14: Product Comparison Engine: "Compare ponni and basmati"
    chat_in = chatbot.ChatRequest(message="Compare ponni and basmati")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Comparison Q: 'Compare ponni and basmati'] -> Reply: {res.reply[:120]}...")
    assert len(res.products) >= 2, "Expected at least 2 products for comparison"
    assert "ponni" in res.reply.lower() and "basmati" in res.reply.lower()
    print("✓ Product Comparison verified")

    print("\n=== 3. Testing Cart Integration ('Add 2 kg rice to cart') ===")
    chat_in = chatbot.ChatRequest(message="Add 2 kg rice to cart")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Q: 'Add 2 kg rice to cart'] -> Reply: {res.reply[:120]}...")
    assert len(res.actions) > 0, "Expected cart action"
    action = res.actions[0]
    assert action.type == "ADD_TO_CART", f"Unexpected action: {action}"
    assert action.quantity == 2, f"Expected qty 2, got {action.quantity}"
    print(f"✓ Cart action generated: Add {action.quantity} of '{action.product_name}'")

    print("\n=== 4. Testing Order Tracking (Guest vs Authenticated) ===")
    # Guest user
    chat_in = chatbot.ChatRequest(message="My order status enna?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=req, db=db)
    print(f"[Guest Q: 'My order status enna?'] -> Reply: {res.reply}")
    assert "login" in res.reply.lower()
    print("✓ Customer privacy maintained: Guest prompted to log in")

    # Authenticated user
    customer = db.query(models.User).filter(models.User.email == "customer@grocery.com").first()
    assert customer is not None, "Customer user not found in DB"
    cust_token = security.create_access_token(subject=customer.email, role=customer.role, user_id=customer.id)
    cust_req = build_mock_request(token=cust_token)

    chat_in = chatbot.ChatRequest(message="My order status enna?")
    res = chatbot.chat_with_sakthi_ai(chat_in=chat_in, request=cust_req, db=db)
    print(f"[Customer Q: 'My order status enna?'] -> Reply: {res.reply[:120]}...")
    if res.orders:
        print(f"✓ Successfully retrieved {len(res.orders)} customer orders securely. Top: {res.orders[0].order_id} ({res.orders[0].status})")
    else:
        print("✓ Authenticated user handled correctly (no historical orders yet)")

    print("\n=== 5. Testing Admin AI Assistant Updates in /analytics/ai-assistant ===")
    admin = db.query(models.User).filter(models.User.role == "admin").first()
    assert admin is not None, "Admin user not found in DB"

    # Query 1: "Today's sales evlo?"
    res = analytics.query_ai_assistant(query_in=schemas.AIAssistantQuery(query="Today's sales evlo?"), db=db, current_user=admin)
    print(f"[Admin Q: 'Today's sales evlo?'] -> Answer: {res.answer[:120]}...")
    assert "sales" in res.answer.lower() or "today" in res.answer.lower()
    print("✓ Tanglish sales query succeeded")

    # Query 2: "Show pending orders"
    res = analytics.query_ai_assistant(query_in=schemas.AIAssistantQuery(query="Show pending orders"), db=db, current_user=admin)
    print(f"[Admin Q: 'Show pending orders'] -> Answer: {res.answer[:120]}...")
    assert "pending" in res.answer.lower() or "orders" in res.answer.lower()
    print("✓ Pending orders query succeeded")

    # Query 3: "What is this month's revenue?"
    res = analytics.query_ai_assistant(query_in=schemas.AIAssistantQuery(query="What is this month's revenue?"), db=db, current_user=admin)
    print(f"[Admin Q: 'What is this month's revenue?'] -> Answer: {res.answer[:120]}...")
    assert "revenue" in res.answer.lower() or "month" in res.answer.lower()
    print("✓ Monthly revenue query succeeded")

    # Query 4: "Which products are low stock?"
    res = analytics.query_ai_assistant(query_in=schemas.AIAssistantQuery(query="Which products are low stock?"), db=db, current_user=admin)
    print(f"[Admin Q: 'Which products are low stock?'] -> Answer: {res.answer[:120]}...")
    assert "stock" in res.answer.lower() or "restock" in res.answer.lower()
    print("✓ Low stock query succeeded")

    # Query 5: "Which product sold the most?"
    res = analytics.query_ai_assistant(query_in=schemas.AIAssistantQuery(query="Which product sold the most?"), db=db, current_user=admin)
    print(f"[Admin Q: 'Which product sold the most?'] -> Answer: {res.answer[:120]}...")
    assert "best-selling" in res.answer.lower() or "sold" in res.answer.lower()
    print("✓ Top selling query succeeded")

    print("\n=======================================================")
    print("🎉 ALL CHATBOT BACKEND TESTS PASSED SUCCESSFULLY!")
    print("=======================================================")

if __name__ == "__main__":
    run_tests()
