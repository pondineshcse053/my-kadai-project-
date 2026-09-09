import os
import re
import json
from typing import List, Optional, Dict, Any, Union
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func, desc
import httpx

from ..database import get_db
from ..config import settings
from .. import models, security

router = APIRouter(prefix="/chat", tags=["AI Chatbot"])

# ----------------- SCHEMAS -----------------

class ChatHistoryItem(BaseModel):
    role: str = Field(..., description="Role: 'user', 'assistant', or 'model'")
    content: str = Field(..., description="Message text")

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, description="Customer chat message")
    userId: Optional[Union[int, str]] = Field(None, description="Optional user ID")
    history: Optional[List[ChatHistoryItem]] = Field(default_factory=list, description="Previous conversation turns")

class ChatProductItem(BaseModel):
    id: int
    name: str
    name_ta: Optional[str] = None
    brand: Optional[str] = None
    price: float
    discount_price: Optional[float] = None
    stock_quantity: int
    unit: str
    image_url: Optional[str] = None
    category_name: Optional[str] = None
    is_out_of_stock: bool = False

class ChatOrderItem(BaseModel):
    id: int
    order_id: str
    created_at: str
    status: str
    final_amount: float
    estimated_delivery_time: Optional[str] = None
    items_count: int
    items_summary: List[str]

class RecipeIngredientItem(BaseModel):
    name: str
    quantity: Optional[str] = None
    product_id: Optional[int] = None
    product_name: Optional[str] = None
    price: Optional[float] = None
    unit: Optional[str] = None
    is_available: bool = False
    image_url: Optional[str] = None

class ChatRecipeItem(BaseModel):
    recipe_name: str
    dish_name_tamil: Optional[str] = None
    servings: Optional[str] = None
    prep_time: Optional[str] = None
    ingredients: List[RecipeIngredientItem] = []
    instructions: Optional[List[str]] = []
    total_cost: float = 0.0
    available_items_count: int = 0

class ChatAction(BaseModel):
    type: str  # "ADD_TO_CART", "NAVIGATE", "VIEW_OFFERS", "CONTACT_STORE", "TRACK_ORDER"
    product_id: Optional[int] = None
    quantity: Optional[int] = 1
    product_name: Optional[str] = None
    price: Optional[float] = None
    url: Optional[str] = None
    label: Optional[str] = None

class ChatResponse(BaseModel):
    reply: str
    products: List[ChatProductItem] = []
    orders: List[ChatOrderItem] = []
    recipe: Optional[ChatRecipeItem] = None
    actions: List[ChatAction] = []
    suggestions: List[str] = []

# ----------------- LANGUAGE & TRANSLATION DICTIONARIES -----------------

TAMIL_TRANSLATIONS = {
    "rice": ["rice", "arisi", "ponni", "basmati", "daawat", "saadham", "chaval", "அரிசி", "சாப்பாடு", "புழுங்கல்", "பச்சரிசி", "பிரியாணி அரிசி"],
    "sugar": ["sugar", "sakkarai", "seeni", "naattu sakkarai", "nattu sakkarai", "சர்க்கரை", "சீனி", "நாட்டுச்சர்க்கரை", "நாட்டு சர்க்கரை", "வெல்லம்", "jaggery", "parrys"],
    "milk": ["milk", "paal", "dairy", "curd", "thayir", "பால்", "தயிர்", "மோர்", "ஆவின்", "aavin"],
    "paneer": ["paneer", "malai paneer", "பன்னீர்", "மலாய் பன்னீர்", "milky mist"],
    "butter": ["butter", "vennai", "வெண்ணெய்", "table butter", "amul"],
    "eggs": ["egg", "eggs", "muttai", "முட்டை", "நாட்டு முட்டை", "farm fresh"],
    "atta": ["atta", "aashirvaad", "wheat", "godhumai", "flour", "maida", "ஆட்டா", "கோதுமை", "மாவு", "மைதா", "pillsbury", "chakki"],
    "dal": ["dal", "dhal", "paruppu", "toor", "moong", "urad", "chana", "pigeon", "பருப்பு", "துவரம்பருப்பு", "துவரம் பருப்பு", "உளுந்து", "பாசிப்பருப்பு", "துவரை", "கடலைப்பருப்பு", "tata sampann"],
    "oil": ["oil", "ennai", "sunflower", "gingelly", "sesame", "ghee", "nei", "idhayam", "எண்ணெய்", "நெய்", "நல்லெண்ணெய்", "தேங்காய் எண்ணெய்", "கடலை எண்ணெய்"],
    "ghee": ["ghee", "nei", "பசு நெய்", "ஆவின் நெய்", "cow ghee", "pure ghee"],
    "halwa": ["halwa", "alwa", "அல்வா", "திருநெல்வேலி அல்வா", "ஹல்வா", "கோதுமை அல்வா"],
    "murukku": ["murukku", "முறுக்கு", "கை முறுக்கு", "grand sweets"],
    "chips": ["chips", "potato chips", "சிப்ஸ்", "உருளைக்கிழங்கு சிப்ஸ்", "lays"],
    "biscuits": ["biscuit", "biscuits", "cookies", "பிஸ்கட்", "குக்கீஸ்", "croissant"],
    "snacks": ["snacks", "snack", "mixture", "sweets", "mittai", "ஸ்நாக்ஸ்", "மிட்டாய்", "காரச்சேவு"],
    "salt": ["salt", "uppu", "உப்பு", "கல் உப்பு", "தூள் உப்பு"],
    "tea": ["tea", "tea thool", "green tea", "taj mahal", "டீ", "தேநீர்", "டீத்தூள்"],
    "coffee": ["coffee", "kaapi", "filter coffee", "narasu", "காபி", "காபித்தூள்"],
    "soap": ["soap", "soaps", "medimix", "bathing soap", "சோப்பு", "சோப்"],
    "toothpaste": ["toothpaste", "dabur", "பற்பசை", "red toothpaste", "colgate"],
    "detergent": ["surf", "surf excel", "detergent", "washing powder", "துணி பவுடர்"],
    "dishwash": ["vim", "dishwash", "dish wash", "பாத்திரம் கழுவும்", "பாத்திரம்"],
    "baby": ["baby", "wipes", "baby wipes", "pampers", "diaper", "diapers", "himalaya", "டயப்பர்", "குழந்தை"],
    "vegetables": ["vegetable", "vegetables", "kaikari", "onion", "vengayam", "tomato", "thakkali", "potato", "urulai", "காய்கறி", "வெங்காயம்", "தக்காளி", "நாட்டு தக்காளி", "உருளைக்கிழங்கு"],
    "fruits": ["fruit", "fruits", "pazham", "banana", "apple", "பழம்", "வாழைப்பழம்", "ஆப்பிள்", "பூவன்"],
    "juice": ["juice", "apple juice", "drinks", "beverages", "பழச்சாறு", "ஜூஸ்"],
    "spices": ["spices", "masala", "milagai", "chilli", "turmeric", "manjal", "coriander", "malli", "seeragam", "jeera", "sambar", "sakthi", "aachi", "மசாலா", "மிளகாய்", "மஞ்சள்", "சீரகம்", "மிளகு", "கடுகு", "சாம்பார் பொடி"]
}

TANGLISH_KEYWORDS = [
    "enna", "evlo", "evvalavu", "irukka", "venum", "kedaikuma", "enga", 
    "iruku", "paal", "arisi", "sakkarai", "seeni", "ennai", "paruppu", 
    "vela", "vilai", "thanga", "pannu", "vanakkam", "sollunga", "illai",
    "kammi", "kudunga", "enakku", "ungaloda", "romba", "nandri", "pathi",
    "eppadi", "solla", "epdi", "panradhu", "poduradhu", "kadan", "udhar",
    "vaanga", "mudiyuma", "kada", "kadai", "neram", "thirakkum", "yaar",
    "yaaru", "anuppa", "anuppalaama", "vandhu", "edhula", "edhu", "panna",
    "seivathu", "seiyanum", "kalanthu", "vanganum", "send", "kattunga", "podu"
]

def is_tamil_script(query: str) -> bool:
    return bool(re.search(r"[\u0B80-\u0BFF]", query))

def detect_language(query: str) -> str:
    if is_tamil_script(query):
        return "tamil"
    low = query.lower()
    for kw in TANGLISH_KEYWORDS:
        if re.search(rf"\b{re.escape(kw)}\b", low):
            return "tanglish"
    return "english"

def get_current_user_from_header(request: Request, db: Session) -> Optional[models.User]:
    auth_header = request.headers.get("Authorization") or request.headers.get("authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    token = auth_header.split(" ")[1]
    try:
        from jose import jwt
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email: str = payload.get("sub")
        if not email:
            return None
        return db.query(models.User).filter(models.User.email == email, models.User.is_active == True).first()
    except Exception:
        return None

def extract_quantity(text: str) -> int:
    m = re.search(r"\b(\d+)\s*(kg|kilo|litre|l|pack|packet|piece|pc|g|gram)?\b", text.lower())
    if m:
        try:
            val = int(m.group(1))
            if 1 <= val <= 50:
                return val
        except Exception:
            pass
    return 1

# ----------------- LIVE WEBSITE DATA CONTEXT BUILDER -----------------

def build_store_context(db: Session, current_user: Optional[models.User]) -> Dict[str, Any]:
    """
    Assembles real, live database grounding:
    - Products catalog with prices, discount prices, units, and stock
    - Categories list
    - Active coupons
    - Current user's cart (if logged in)
    - Current user's recent orders (if logged in)
    - Store settings, timings, and policies
    """
    store_settings = db.query(models.Settings).first()
    store_name = store_settings.store_name if store_settings else "Nellai Sri Sakthi Store"
    store_phone = store_settings.store_phone if store_settings else "+91 99652 26896"
    store_whatsapp = store_settings.whatsapp_number if store_settings else "+91 99652 26896"
    store_hours = store_settings.business_hours if store_settings else "07:00 AM - 10:00 PM (Monday - Sunday)"
    store_address = store_settings.store_address if store_settings else "தாராபுரம் ரோடு, அவினாசிபாளையம், திருப்பூர் - 641654"
    delivery_fee = store_settings.delivery_charge if store_settings else 0.0

    # Active categories
    categories = db.query(models.Category).filter(models.Category.is_active == True).order_by(models.Category.display_order.asc()).all()
    categories_summary = [c.name for c in categories]

    # Active products
    products = db.query(models.Product).options(joinedload(models.Product.category)).filter(models.Product.status == "active").all()
    catalog_items = []
    for p in products:
        eff_price = p.discount_price if p.discount_price else p.price
        stock_status = f"{p.stock_quantity} {p.unit} in stock" if p.stock_quantity > 0 else "OUT OF STOCK"
        catalog_items.append({
            "id": p.id,
            "name": p.name,
            "name_ta": p.name_ta or "",
            "brand": p.brand or "",
            "category": p.category.name if p.category else "",
            "price": p.price,
            "discount_price": p.discount_price,
            "effective_price": eff_price,
            "unit": p.unit,
            "stock_quantity": p.stock_quantity,
            "stock_status": stock_status
        })

    # Active coupons
    coupons = db.query(models.Coupon).filter(models.Coupon.is_active == True).all()
    coupon_summaries = []
    for c in coupons:
        discount_desc = f"{c.percentage_discount}% off" if c.discount_type == "percentage" else f"₹{c.fixed_amount_discount} flat off"
        coupon_summaries.append(f"Code: {c.code} ({discount_desc}, Min order: ₹{c.min_order_amount})")

    # User Cart
    user_cart = []
    cart_total = 0.0
    if current_user:
        cart_records = db.query(models.Cart).options(joinedload(models.Cart.product)).filter(models.Cart.user_id == current_user.id).all()
        for ci in cart_records:
            if ci.product:
                eff = ci.product.discount_price if ci.product.discount_price else ci.product.price
                item_subtotal = eff * ci.quantity
                cart_total += item_subtotal
                user_cart.append({
                    "product_id": ci.product.id,
                    "name": ci.product.name,
                    "quantity": ci.quantity,
                    "unit": ci.product.unit,
                    "unit_price": eff,
                    "subtotal": item_subtotal
                })

    # User Orders
    user_orders = []
    if current_user:
        orders_records = db.query(models.Order).options(joinedload(models.Order.items).joinedload(models.OrderItem.product)).filter(
            models.Order.user_id == current_user.id
        ).order_by(models.Order.created_at.desc()).limit(5).all()

        for ord_rec in orders_records:
            items_list = [f"{item.product.name if item.product else 'Item'} x {item.quantity}" for item in ord_rec.items]
            user_orders.append({
                "id": ord_rec.id,
                "order_id": f"ORD{ord_rec.id:04d}",
                "status": ord_rec.status,
                "final_amount": ord_rec.final_amount,
                "created_at": ord_rec.created_at.strftime("%B %d, %Y") if ord_rec.created_at else "",
                "items": items_list
            })

    return {
        "store_name": store_name,
        "store_address": store_address,
        "store_phone": store_phone,
        "store_whatsapp": store_whatsapp,
        "store_hours": store_hours,
        "delivery_fee": delivery_fee,
        "categories": categories_summary,
        "catalog": catalog_items,
        "coupons": coupon_summaries,
        "user_cart": user_cart,
        "cart_total": cart_total,
        "user_orders": user_orders,
        "current_user_name": current_user.name if current_user else None
    }

# ----------------- GEMINI GENERATIVE AI CALLER -----------------

def call_gemini_api(
    user_message: str,
    history: List[ChatHistoryItem],
    context: Dict[str, Any],
    lang: str
) -> Optional[str]:
    api_key = settings.GEMINI_API_KEY or settings.AI_API_KEY or os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        return None

    model = settings.AI_MODEL or "gemini-1.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    # Build concise grounding text
    catalog_lines = [
        f"• ID:{item['id']} {item['name']} ({item['name_ta']}) | Brand:{item['brand']} | Cat:{item['category']} | Price:₹{item['effective_price']}/{item['unit']} | Stock:{item['stock_status']}"
        for item in context["catalog"][:60]
    ]
    catalog_text = "\n".join(catalog_lines)

    user_info = "Guest customer (Not logged in)"
    if context["current_user_name"]:
        user_info = f"Logged-in Customer: {context['current_user_name']}"
        if context["user_cart"]:
            cart_str = ", ".join([f"{c['name']} ({c['quantity']} {c['unit']})" for c in context["user_cart"]])
            user_info += f"\nCurrent Active Cart: {cart_str} | Total: ₹{context['cart_total']:.2f}"
        else:
            user_info += "\nCurrent Active Cart is empty."
        if context["user_orders"]:
            orders_str = "\n".join([f"Order #{o['order_id']}: Status '{o['status']}', Total ₹{o['final_amount']}, Items: {', '.join(o['items'])}" for o in context["user_orders"]])
            user_info += f"\nRecent Customer Orders:\n{orders_str}"

    system_instruction = (
        f"You are Sakthi AI Assistant, the official AI grocery assistant for '{context['store_name']}' (ஸ்ரீ சக்தி ஸ்டோர்), "
        f"located at {context['store_address']}. Phone: {context['store_phone']}, WhatsApp: {context['store_whatsapp']}.\n"
        f"Business Hours: {context['store_hours']}.\n"
        f"Delivery: Express doorstep delivery across Avinashipalayam/Tiruppur within 1-2 hours. Free delivery for local orders.\n"
        f"Payment Methods: Cash on Delivery (COD), UPI (GPay, PhonePe, Paytm QR), Cards, and Monthly Customer Credit (Udhar Khata) for regulars.\n"
        f"Active Coupons: {', '.join(context['coupons']) if context['coupons'] else 'WELCOME10 (10% off)'}.\n\n"
        f"CUSTOMER ACCOUNT & LIVE WEBSITE CONTEXT:\n{user_info}\n\n"
        f"LIVE STORE PRODUCT CATALOG:\n{catalog_text}\n\n"
        f"MANDATORY GUIDELINES:\n"
        f"1. Language Adaptation: Understand Tamil, English, and Tanglish. Reply in the EXACT same language and tone as the user.\n"
        f"   - If user asks in Tanglish (e.g. 'rice price enna', 'product list send pannu'), reply in natural Tanglish.\n"
        f"   - If user asks in Tamil script, reply in Tamil script.\n"
        f"   - If user asks in English, reply in English.\n"
        f"2. Maintain Conversation Context: Accurately understand follow-up questions, pronouns, and previous references.\n"
        f"3. Strict Grounding: For product prices, stock, delivery, cart, and orders, ONLY use the real live data above. NEVER hallucinate or invent fake prices or stock. If a product is not in the catalog, state politely that it is currently not available in our store.\n"
        f"4. General AI Knowledge: For general questions (such as cooking recipes like sambar, rasam, biryani, dish ideas with groceries, health benefits of ingredients, tips, etc.), answer using your broad AI knowledge while connecting back to ingredients available in our store.\n"
        f"5. Clarification: If the user query is ambiguous, politely ask for clarification.\n"
        f"6. Formatting: Use neat markdown with bold titles, bullet points, and pricing symbols (₹) for easy readability."
    )

    # Format multi-turn contents
    gemini_contents = []
    for turn in history[-8:]:  # keep last 8 turns for context
        role = "user" if turn.role.lower() in ("user", "customer") else "model"
        gemini_contents.append({
            "role": role,
            "parts": [{"text": turn.content}]
        })

    # Append current message
    gemini_contents.append({
        "role": "user",
        "parts": [{"text": user_message}]
    })

    payload = {
        "system_instruction": {
            "parts": [{"text": system_instruction}]
        },
        "contents": gemini_contents,
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 800
        }
    }

    try:
        with httpx.Client(timeout=12.0) as client:
            resp = client.post(url, json=payload)
            if resp.status_code == 200:
                data = resp.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts:
                        return parts[0].get("text", "").strip()
            else:
                print(f"Gemini API returned status {resp.status_code}: {resp.text}")
    except Exception as e:
        print(f"Gemini API invocation error: {e}")

    return None

# ----------------- DYNAMIC CONTEXTUAL KNOWLEDGE ENGINE (SMART FALLBACK) -----------------

SEARCH_STOP_WORDS = {
    'price', 'rate', 'cost', 'list', 'enna', 'evlo', 'evvalavu', 'irukka',
    'iruku', 'kedaikuma', 'kudunga', 'venum', 'vanganum', 'show', 'please',
    'details', 'pathi', 'sollunga', 'kattunga', 'theva', 'what', 'is', 'the',
    'how', 'much', 'for', 'any', 'and', 'with', 'you', 'have', 'store',
    'website', 'product', 'products', 'items', 'item', 'packet', 'pack',
    'kg', 'kilo', 'litre', 'give', 'me', 'tell', 'about', 'available',
    'stock', 'vilai', 'vela', 'irukku', 'enga', 'parunga', 'varum', 'aagum',
    'this', 'that', 'there', 'here', 'can', 'will', 'want', 'need', 'buy',
    'order', 'cart', 'send', 'pannu', 'panna', 'sollu'
}

def to_chat_product_item(p: models.Product) -> ChatProductItem:
    return ChatProductItem(
        id=p.id,
        name=p.name,
        name_ta=p.name_ta,
        brand=p.brand,
        price=p.price,
        discount_price=p.discount_price,
        stock_quantity=p.stock_quantity,
        unit=p.unit,
        image_url=p.image_url,
        category_name=p.category.name if p.category else None,
        is_out_of_stock=p.stock_quantity <= 0
    )

def extract_budget_limit(query: str) -> Optional[float]:
    low = query.lower()
    m = re.search(r"(?:under|below|less than|within|kula|kulla|<=|<)\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)", low)
    if m:
        try:
            return float(m.group(1))
        except ValueError:
            pass
    m2 = re.search(r"(\d+(?:\.\d+)?)\s*(?:rs\.?|rupees|rooba|rubai)?\s*(?:kula|kulla|below|under)", low)
    if m2:
        try:
            return float(m2.group(1))
        except ValueError:
            pass
    m3 = re.search(r"(?:under|below|within)\s+(\d+(?:\.\d+)?)\s*(?:rs|rupees|rooba)?", low)
    if m3:
        try:
            return float(m3.group(1))
        except ValueError:
            pass
    return None

def search_database_products(
    query_text: str,
    db: Session,
    history: Optional[List[ChatHistoryItem]] = None,
    limit: int = 8
) -> List[models.Product]:
    """
    Intelligently searches products in SQLite based on query terms,
    Tamil/Tanglish synonyms, category, brand, budget filters, and conversation context.
    """
    raw = query_text.lower().strip()
    budget_limit = extract_budget_limit(raw)

    words = re.findall(r'[\w\u0B80-\u0BFF]+', raw)
    filtered_words = [w for w in words if w not in SEARCH_STOP_WORDS and len(w) >= 2]

    search_terms = set(filtered_words)

    # 1. Expand synonyms using word-boundary regex matching
    for key, syns in TAMIL_TRANSLATIONS.items():
        for syn in syns:
            if re.search(rf"(?:^|\s|\b){re.escape(syn)}(?:$|\s|\b)", raw):
                search_terms.add(key)
                search_terms.update([s for s in syns if len(s) >= 3 and s not in SEARCH_STOP_WORDS])
                break

    # 2. Check recent history if current message has no search terms
    if not search_terms and history:
        for past_msg in reversed(history[-4:]):
            past_raw = past_msg.content.lower().strip()
            for key, syns in TAMIL_TRANSLATIONS.items():
                for syn in syns:
                    if re.search(rf"(?:^|\s|\b){re.escape(syn)}(?:$|\s|\b)", past_raw):
                        search_terms.add(key)
                        search_terms.update([s for s in syns if len(s) >= 3 and s not in SEARCH_STOP_WORDS])
                        break
            if search_terms:
                break

    # 3. Handle pure budget query when no specific item term is present
    if not search_terms:
        if budget_limit is not None:
            return db.query(models.Product).options(joinedload(models.Product.category)).filter(
                models.Product.status == "active",
                models.Product.price <= budget_limit,
                models.Product.stock_quantity > 0
            ).order_by(models.Product.price.asc()).limit(limit).all()
        return []

    primary_conditions = []
    category_conditions = []
    for term in search_terms:
        if len(term) >= 2:
            if term == 'oil':
                primary_conditions.extend([
                    models.Product.name.ilike("% oil%"),
                    models.Product.name.ilike("oil %"),
                    models.Product.name.ilike("%gingelly%"),
                    models.Product.name.ilike("%sesame%"),
                    models.Product.name.ilike("%ghee%"),
                    models.Product.name_ta.ilike("%எண்ணெய்%"),
                    models.Product.name_ta.ilike("%நல்லெண்ணெய்%"),
                ])
                category_conditions.append(models.Product.category.has(models.Category.name.ilike("%oil%")))
            else:
                primary_conditions.extend([
                    models.Product.name.ilike(f"%{term}%"),
                    models.Product.name_ta.ilike(f"%{term}%"),
                    models.Product.brand.ilike(f"%{term}%"),
                ])
                category_conditions.append(models.Product.category.has(models.Category.name.ilike(f"%{term}%")))

    all_conditions = primary_conditions + category_conditions
    if not all_conditions:
        if budget_limit is not None:
            return db.query(models.Product).options(joinedload(models.Product.category)).filter(
                models.Product.status == "active",
                models.Product.price <= budget_limit,
                models.Product.stock_quantity > 0
            ).order_by(models.Product.price.asc()).limit(limit).all()
        return []

    name_match_clause = or_(*primary_conditions) if primary_conditions else None

    query = db.query(models.Product).options(joinedload(models.Product.category)).filter(
        models.Product.status == "active",
        or_(*all_conditions)
    )

    if budget_limit is not None:
        query = query.filter(models.Product.price <= budget_limit)

    if name_match_clause is not None:
        matched = query.order_by(
            desc(name_match_clause),
            desc(models.Product.stock_quantity > 0),
            desc(models.Product.stock_quantity)
        ).limit(limit).all()
    else:
        matched = query.order_by(
            desc(models.Product.stock_quantity > 0),
            desc(models.Product.stock_quantity)
        ).limit(limit).all()

    # Deduplicate preserving order and budget limit
    seen = set()
    deduped = []
    for p in matched:
        if p.id not in seen:
            if budget_limit is not None and p.price > budget_limit:
                continue
            seen.add(p.id)
            deduped.append(p)

    return deduped

def resolve_context_product(query: str, history: List[ChatHistoryItem], db: Session) -> Optional[models.Product]:
    results = search_database_products(query, db, history, limit=1)
    return results[0] if results else None

# ----------------- SOUTH INDIAN RECIPES KNOWLEDGE BASE -----------------

SOUTH_INDIAN_RECIPES = {
    "sambar": {
        "name": "Traditional South Indian Sambar",
        "name_ta": "பாரம்பரிய நாட்டு சாம்பார்",
        "servings": "4 persons",
        "prep_time": "25 mins",
        "ingredients": [
            {"name": "Toor Dal (துவரம்பருப்பு)", "search": "toor dal", "qty": "1 cup / 200g"},
            {"name": "Sakthi Sambar Masala Powder", "search": "sambar", "qty": "2 tbsp"},
            {"name": "Aachi Turmeric Powder (மஞ்சள் தூள்)", "search": "turmeric", "qty": "1/2 tsp"},
            {"name": "Country Red Tomatoes (நாட்டு தக்காளி)", "search": "tomato", "qty": "2 nos"},
            {"name": "Idhayam Gingelly Oil (நல்லெண்ணெய்)", "search": "oil", "qty": "2 tbsp"},
        ],
        "steps": [
            "குக்கரில் துவரம்பருப்பை மஞ்சள் தூள் மற்றும் சிறிது நல்லெண்ணெய் சேர்த்து 3-4 விசில் விட்டு குழைய வேகவைக்கவும்.",
            "கடாயில் நல்லெண்ணெய் ஊற்றி கடுகு, சீரகம், கறிவேப்பிலை, பெருங்காயம் தாளிக்கவும்.",
            "நறுக்கிய வெங்காயம், தக்காளி மற்றும் காய்கறிகளை வதக்கி, சாம்பார் பொடி மற்றும் உப்பு சேர்க்கவும்.",
            "புளிக்கரைசல் மற்றும் வெந்த பருப்பைச் சேர்த்து 10 நிமிடங்கள் கொதிக்க விட்டு கொத்தமல்லி தழை தூவி இறக்கவும்!"
        ],
        "steps_en": [
            "Pressure-cook Toor Dal with turmeric and a few drops of oil for 3-4 whistles until soft.",
            "In a pan, temper mustard, cumin seeds, curry leaves, and asafoetida in gingelly oil.",
            "Sauté chopped onions, tomatoes, and vegetables, then add sambar powder and salt.",
            "Pour tamarind extract and mashed dal; simmer on medium flame for 10 minutes and garnish with fresh coriander!"
        ]
    },
    "rasam": {
        "name": "Spicy Country Tomato Rasam",
        "name_ta": "மணமணக்கும் தக்காளி ரசம்",
        "servings": "4 persons",
        "prep_time": "15 mins",
        "ingredients": [
            {"name": "Country Red Tomatoes (நாட்டு தக்காளி)", "search": "tomato", "qty": "3 nos"},
            {"name": "Organic Toor Dal (துவரம்பருப்பு)", "search": "toor dal", "qty": "2 tbsp boiled"},
            {"name": "Aachi Turmeric Powder (மஞ்சள் தூள்)", "search": "turmeric", "qty": "1/2 tsp"},
            {"name": "Idhayam Gingelly Oil (நல்லெண்ணெய்)", "search": "oil", "qty": "1 tbsp"},
        ],
        "steps": [
            "தக்காளி, புளி மற்றும் கல் உப்பை தண்ணீரில் கைகளால் நன்கு கரைத்துக் கொள்ளவும்.",
            "சீரகம், மிளகு, பூண்டு ஆகியவற்றை நசுக்கி தக்காளி கரைசலில் கலக்கவும்.",
            "கடாயில் நல்லெண்ணெய் ஊற்றி கடுகு, கறிவேப்பிலை தாளித்து, தக்காளி கரைசலை ஊற்றி மஞ்சள் தூள் சேர்க்கவும்.",
            "மேலே நுரை கட்டி வரும்போது கொத்தமல்லி தழை தூவி உடனே அடுப்பை அணைக்கவும் (ரசம் கொதிக்கக் கூடாது)."
        ],
        "steps_en": [
            "Crush tomatoes, tamarind pulp, and salt together in 3 cups of water.",
            "Coarsely pound cumin seeds, black pepper, and garlic cloves and add to the mixture.",
            "Temper mustard seeds and curry leaves in gingelly oil, add the tomato mix and turmeric powder.",
            "Turn off heat immediately when froth forms on top (do not let rasam boil) and garnish with coriander!"
        ]
    },
    "biryani": {
        "name": "Fragrant Basmati Ghee Biryani",
        "name_ta": "மணமணக்கும் பாசுமதி நெய் பிரியாணி",
        "servings": "4-5 persons",
        "prep_time": "40 mins",
        "ingredients": [
            {"name": "Premium Basmati Rice", "search": "basmati", "qty": "500g"},
            {"name": "Aavin Pure Cow Ghee (ஆவின் பசு நெய்)", "search": "ghee", "qty": "3 tbsp"},
            {"name": "Country Red Tomatoes (நாட்டு தக்காளி)", "search": "tomato", "qty": "2 nos"},
            {"name": "Full Cream Milk / Curd (பசும்பால்)", "search": "milk", "qty": "1/2 cup"},
            {"name": "Aachi Turmeric Powder (மஞ்சள் தூள்)", "search": "turmeric", "qty": "1/2 tsp"},
        ],
        "steps": [
            "பாசுமதி அரிசியை கழுவி 20 நிமிடங்கள் ஊற வைக்கவும்.",
            "குக்கரில் ஆவின் பசு நெய் ஊற்றி வாசனை மசாலாக்கள், வெங்காயம், தக்காளி, இஞ்சி பூண்டு விழுது வதக்கவும்.",
            "மஞ்சள் தூள், தயிர், புதினா, கொத்தமல்லி இலைகள் சேர்த்து மணம் வரும் வரை வதக்கவும்.",
            "1 பங்கு அரிசிக்கு 1.5 பங்கு தண்ணீர் ஊற்றி கொதித்ததும் அரிசி சேர்த்து மூடி 1 விசில் விட்டு இறக்கி பரிமாறவும்!"
        ],
        "steps_en": [
            "Rinse and soak Basmati Rice in clean water for 20 minutes.",
            "In a pressure cooker, heat pure cow ghee and sauté whole spices, sliced onions, tomatoes, and ginger-garlic paste.",
            "Add turmeric, curd/milk, fresh mint, coriander leaves, and salt.",
            "Add 1.5 cups water per cup of rice, bring to a boil, add drained rice, and cook on medium for 1 whistle!"
        ]
    },
    "pongal": {
        "name": "Nellai Special Ghee Ven Pongal",
        "name_ta": "நெல்லை நெய் வெண் பொங்கல்",
        "servings": "3-4 persons",
        "prep_time": "25 mins",
        "ingredients": [
            {"name": "Nellai Deluxe Ponni Rice", "search": "ponni", "qty": "1 cup"},
            {"name": "Organic Whole Urad Dal / Pulses", "search": "dal", "qty": "1/3 cup"},
            {"name": "Aavin Pure Cow Ghee (ஆவின் பசு நெய்)", "search": "ghee", "qty": "4 tbsp"},
        ],
        "steps": [
            "பச்சரிசி மற்றும் பருப்பை ஒன்றாகக் கழுவி 4 கப் தண்ணீர், உப்பு சேர்த்து 4 விசில் விட்டு குழைய வேகவைக்கவும்.",
            "கடாயில் தாராளமாக ஆவின் பசு நெய் ஊற்றி மிளகு, சீரகம், பொடியாக நறுக்கிய இஞ்சி, முந்திரி பொன்னிறமாக வதக்கவும்.",
            "தாளித்த நறுமண நெய்க் கலவையை வெந்த பொங்கலில் ஊற்றி நன்கு கிளறி சுடச்சுட தேங்காய் சட்னியுடன் பரிமாறவும்!"
        ],
        "steps_en": [
            "Wash rice and dal together, add 4 cups water and salt, cook for 4 whistles until soft and mashed.",
            "In a pan, melt generous pure cow ghee and roast black pepper, cumin seeds, grated ginger, and cashews until golden.",
            "Pour hot ghee tempering over the mashed pongal, mix thoroughly, and serve steaming hot with coconut chutney!"
        ]
    },
    "halwa": {
        "name": "Authentic Nellai Wheat Halwa",
        "name_ta": "திருநெல்வேலி கோதுமை அல்வா",
        "servings": "4-6 persons",
        "prep_time": "45 mins",
        "ingredients": [
            {"name": "Nellai Special Halwa Box", "search": "halwa", "qty": "Ready to eat 500g"},
            {"name": "Whole Wheat Flour (Atta)", "search": "atta", "qty": "1 cup"},
            {"name": "Aavin Pure Cow Ghee (ஆவின் பசு நெய்)", "search": "ghee", "qty": "1/2 cup"},
            {"name": "Organic Nattu Sakkarai / Refined Sugar", "search": "sugar", "qty": "1.5 cup"},
        ],
        "steps": [
            "எங்கள் ஸ்டோரில் பாரம்பரிய நெல்லை கோதுமை அல்வா நேர்த்தியான சுவையில் உடனடியாகக் கிடைக்கிறது!",
            "வீட்டிலேயே செய்ய: கோதுமை பால் எடுத்து, நெய் மற்றும் நாட்டுச் சர்க்கரை சேர்த்து மிதமான தீயில் விடாமல் கிளறி சுருள இறக்கவும்."
        ],
        "steps_en": [
            "Nellai Special Halwa is available fresh and ready-to-eat directly at our store!",
            "To make at home: extract wheat milk, simmer with melted cow ghee and unrefined sugar on medium heat until glossy."
        ]
    },
    "coffee": {
        "name": "Traditional South Indian Filter Coffee",
        "name_ta": "கும்பகோணம் டிகிரி பில்டர் காபி",
        "servings": "2-3 cups",
        "prep_time": "10 mins",
        "ingredients": [
            {"name": "Narasu's Udhayam Filter Coffee Powder", "search": "coffee", "qty": "2 tbsp"},
            {"name": "Full Cream Milk (ஆவின் பசும்பால்)", "search": "milk", "qty": "1 packet (500ml)"},
            {"name": "Pure Refined Sugar / Nattu Sakkarai", "search": "sugar", "qty": "2 tsp"},
        ],
        "steps": [
            "பில்டரில் காபி தூள் போட்டு சூடான கொதிக்கும் நீரை ஊற்றி டிகாக்ஷன் இறக்கவும்.",
            "பசும்பாலை நன்கு பொங்கக் காய்ச்சவும்.",
            "டம்ளரில் தேவையான அளவு சர்க்கரை, சூடான பால், 30ml டிகாக்ஷன் சேர்த்து நுரை வர ஆற்றி அருந்தவும்!"
        ],
        "steps_en": [
            "Add coffee powder to the filter upper compartment, pour boiling water and brew strong decoction.",
            "Boil fresh full cream cow milk.",
            "Mix 30ml decoction with hot milk and sugar; froth between davarah and tumbler for perfect crema!"
        ]
    },
    "tea": {
        "name": "Masala Cardamom Chai",
        "name_ta": "மணமணக்கும் மசாலா டீ",
        "servings": "2-3 cups",
        "prep_time": "10 mins",
        "ingredients": [
            {"name": "Taj Mahal Premium Tea", "search": "tea", "qty": "2 tsp"},
            {"name": "Full Cream Milk (ஆவின் பசும்பால்)", "search": "milk", "qty": "1 packet (500ml)"},
            {"name": "Pure Refined Sugar / Nattu Sakkarai", "search": "sugar", "qty": "2 tsp"},
        ],
        "steps": [
            "பாத்திரத்தில் தண்ணீர் மற்றும் பால் ஊற்றி கொதிக்க வைக்கவும்.",
            "தேயிலை, தட்டிய இஞ்சி, ஏலக்காய் சேர்த்து 3-5 நிமிடங்கள் கொதிக்க விடவும்.",
            "சர்க்கரை அல்லது நாட்டுச் சர்க்கரை சேர்த்து வடிகட்டி சூடாகப் பருகவும்!"
        ],
        "steps_en": [
            "Bring water and fresh milk to a boil in a saucepan.",
            "Add tea leaves, crushed fresh ginger, and cardamom pods; simmer for 4 minutes.",
            "Stir in sugar or country brown sugar, strain into cups, and enjoy piping hot!"
        ]
    }
}

def build_recipe_response(
    dish_key: str,
    recipe_info: Dict[str, Any],
    db: Session,
    is_tanglish: bool,
    store_name: str
) -> ChatResponse:
    recipe_ingredients = []
    matched_products = []
    total_cost = 0.0

    for ing in recipe_info["ingredients"]:
        p = db.query(models.Product).options(joinedload(models.Product.category)).filter(
            models.Product.status == "active",
            models.Product.stock_quantity > 0,
            or_(
                models.Product.name.ilike(f"%{ing['search']}%"),
                models.Product.name_ta.ilike(f"%{ing['search']}%"),
                models.Product.category.has(models.Category.name.ilike(f"%{ing['search']}%"))
            )
        ).order_by(desc(models.Product.stock_quantity)).first()

        if p:
            eff_price = p.discount_price if p.discount_price else p.price
            total_cost += eff_price
            matched_products.append(to_chat_product_item(p))
            recipe_ingredients.append(RecipeIngredientItem(
                name=ing["name"],
                quantity=ing["qty"],
                product_id=p.id,
                product_name=p.name,
                price=eff_price,
                unit=p.unit,
                is_available=True,
                image_url=p.image_url
            ))
        else:
            recipe_ingredients.append(RecipeIngredientItem(
                name=ing["name"],
                quantity=ing["qty"],
                is_available=False
            ))

    available_count = sum(1 for item in recipe_ingredients if item.is_available)
    recipe_dto = ChatRecipeItem(
        recipe_name=recipe_info["name"],
        dish_name_tamil=recipe_info["name_ta"],
        servings=recipe_info["servings"],
        prep_time=recipe_info["prep_time"],
        ingredients=recipe_ingredients,
        instructions=recipe_info["steps"] if is_tanglish else recipe_info["steps_en"],
        total_cost=round(total_cost, 2),
        available_items_count=available_count
    )

    steps_text = "\n".join([f"{i+1}. {st}" for i, st in enumerate(recipe_dto.instructions)])
    ing_text = "\n".join([
        f"• **{item.name}** ({item.quantity}) - " + (f"₹{item.price:.0f} [{item.product_name}]" if item.is_available else "கையிருப்பில் இல்லை")
        for item in recipe_ingredients
    ])

    if is_tanglish:
        reply = (
            f"🍲 **{recipe_info['name_ta']} செய்முறை (Recipe Guide)**\n"
            f"⏱️ நேரம்: {recipe_info['prep_time']} | 👥 அளவு: {recipe_info['servings']}\n\n"
            f"🛒 **தேவையான பொருட்கள் & {store_name} இருப்பு**:\n"
            f"{ing_text}\n\n"
            f"✨ **செய்முறை படிகள்**:\n"
            f"{steps_text}\n\n"
            f"💡 **ஸ்மார்ட் ஷாப்பிங்**: கீழே உள்ள 'Add All Ingredients to Cart' பட்டனை அழுத்தி அனைத்துப் பொருட்களையும் கார்ட்டில் சேர்க்கலாம்!"
        )
    else:
        reply = (
            f"🍲 **{recipe_info['name']} Recipe & Shopping Guide**\n"
            f"⏱️ Prep: {recipe_info['prep_time']} | 👥 Servings: {recipe_info['servings']}\n\n"
            f"🛒 **Ingredients & Live Store Pricing**:\n"
            f"{ing_text}\n\n"
            f"✨ **Step-by-Step Cooking Guide**:\n"
            f"{steps_text}\n\n"
            f"💡 **Smart Shopping**: Click 'Add All Ingredients to Cart' below to add all available ingredients to your shopping basket with one click!"
        )

    actions = [
        ChatAction(
            type="ADD_TO_CART",
            label=f"Add All {available_count} Ingredients (₹{total_cost:.0f})",
            quantity=available_count,
            price=total_cost
        ),
        ChatAction(type="NAVIGATE", label="Go to Cart", url="/cart")
    ]

    return ChatResponse(
        reply=reply,
        products=matched_products,
        recipe=recipe_dto,
        actions=actions,
        suggestions=["Sambar recipe", "Biryani recipe", "Tomato Rasam", "Today's Offers"]
    )

def generate_smart_response(
    query: str,
    history: List[ChatHistoryItem],
    context: Dict[str, Any],
    db: Session,
    current_user: Optional[models.User]
) -> ChatResponse:
    """
    Intelligent dynamic contextual engine that directly queries real database tables
    and understands Tamil, English, and Tanglish to show matching products and answer doubts.
    """
    raw_query = query.strip()
    query_lower = raw_query.lower()
    lang = detect_language(raw_query)
    is_tanglish = (lang in ("tamil", "tanglish"))

    store_name = context["store_name"]
    store_phone = context["store_phone"]
    store_whatsapp = context["store_whatsapp"]
    store_hours = context["store_hours"]
    store_address = context["store_address"]

    # 1. BUDGET FILTER QUERIES ("Show products under 100 rupees", "100 rooba kula items", "under 50 rs")
    budget_limit = extract_budget_limit(query_lower)
    is_budget_query = budget_limit is not None and (
        re.search(r"\b(under|below|less than|within|kula|kulla|budget|rupees|rooba)\b", query_lower) or
        re.search(r"\b(show|kattunga|products|items|list|vilai)\b", query_lower)
    )
    if is_budget_query:
        budget_prods = db.query(models.Product).options(joinedload(models.Product.category)).filter(
            models.Product.status == "active",
            models.Product.price <= budget_limit,
            models.Product.stock_quantity > 0
        ).order_by(models.Product.price.asc()).limit(8).all()

        prod_cards = [to_chat_product_item(p) for p in budget_prods]
        if is_tanglish:
            reply = (
                f"💰 **{store_name} - ₹{budget_limit:.0f} பட்ஜெட்டுக்குள் கிடைக்கும் மளிகைப் பொருட்கள் ({len(budget_prods)} வகைகள்)**:\n\n"
                f"ரூபாய் {budget_limit:.0f}-க்குள் கிடைக்கும் நற்பதமான மளிகைப் பொருட்கள் கீழே வரிசைப்படுத்தப்பட்டுள்ளன. "
                f"கார்ட்டில் சேர்க்க விரும்பும் பொருளின் கீழ் உள்ள **'Add to Cart'** பட்டனை அழுத்தவும்!"
            )
        else:
            reply = (
                f"💰 **{store_name} - Fresh Groceries Under ₹{budget_limit:.0f} ({len(budget_prods)} items)**:\n\n"
                f"Here are top everyday grocery staples priced under ₹{budget_limit:.0f}. "
                f"Click **'Add to Cart'** on any item to add it directly to your shopping cart!"
            )
        return ChatResponse(
            reply=reply,
            products=prod_cards,
            suggestions=["Rice price enna?", "Today's Offers", "Delivery charge evlo?"]
        )

    # 2. RECIPES & COOKING INGREDIENTS ASSISTANT
    is_recipe_query = bool(
        re.search(r"\b(recipe|seivathu|eppadi seiyanum|how to make|how to cook|samayal|cooking|dish|ingredients)\b", query_lower) or
        re.search(r"\b(sambar|rasam|biryani|pongal|halwa|coffee|tea|kaapi)\b", query_lower)
    )
    if is_recipe_query:
        matched_dish = "sambar"
        if "rasam" in query_lower:
            matched_dish = "rasam"
        elif "biryani" in query_lower or "briyani" in query_lower:
            matched_dish = "biryani"
        elif "pongal" in query_lower:
            matched_dish = "pongal"
        elif "halwa" in query_lower or "alwa" in query_lower:
            matched_dish = "halwa"
        elif "coffee" in query_lower or "kaapi" in query_lower:
            matched_dish = "coffee"
        elif "tea" in query_lower or "chai" in query_lower:
            matched_dish = "tea"

        if matched_dish in SOUTH_INDIAN_RECIPES:
            return build_recipe_response(matched_dish, SOUTH_INDIAN_RECIPES[matched_dish], db, is_tanglish, store_name)

    # 3. PRODUCT COMPARISON ("Compare Ponni and Basmati", "Ponni vs Basmati", "edhu best")
    is_compare_query = bool(
        re.search(r"\b(compare|vs|versus|difference between|edhu best|edhu nalladhu|which is better|comparison)\b", query_lower)
    )
    if is_compare_query:
        # Check comparison candidates
        p1, p2 = None, None
        if "ponni" in query_lower and "basmati" in query_lower:
            p1 = db.query(models.Product).filter(models.Product.name.ilike("%ponni%")).first()
            p2 = db.query(models.Product).filter(models.Product.name.ilike("%basmati%")).first()
            comp_text = (
                "⚖️ **பொன்னி அரிசி vs பாசுமதி அரிசி ஒப்பீடு (Comparison)**:\n\n"
                "• **பொன்னி அரிசி (₹68/kg)**: தினசரி மதிய உணவு, சாம்பார் சாதம், மற்றும் இட்லி/தோசைக்கு உகந்தது. ஊட்டச்சத்து நிறைந்தது.\n"
                "• **பாசுமதி அரிசி (₹130/kg)**: பிரியாணி, புலாவ், கீ ரைஸ் மற்றும் விசேஷ உணவுகளுக்கு சிறந்தது. நீண்ட தானியம் & நறுமணம் மிக்கது.\n\n"
                "இரண்டுமே எங்கள் ஸ்டோரில் உயர்ந்த தரத்தில் உடனே கிடைக்கின்றன!"
                if is_tanglish else
                "⚖️ **Ponni Boiled Rice vs Premium Basmati Rice Comparison**:\n\n"
                "• **Ponni Rice (₹68/kg)**: Ideal for daily meals, Sambar/Rasam rice, and traditional South Indian cooking.\n"
                "• **Basmati Rice (₹130/kg)**: Premium long-grain aromatic rice, perfect for Biryani, Pulao, and festive dishes.\n\n"
                "Both products are in stock with live add-to-cart cards below:"
            )
        elif "atta" in query_lower and ("maida" in query_lower or "wheat" in query_lower):
            p1 = db.query(models.Product).filter(models.Product.name.ilike("%aashirvaad%")).first() or db.query(models.Product).filter(models.Product.name.ilike("%atta%")).first()
            p2 = db.query(models.Product).filter(models.Product.name.ilike("%wheat flour%")).first()
            comp_text = (
                "⚖️ **கோதுமை மாவு வகைகள் (Wheat Flour Comparison)**:\n\n"
                "• **ஆஷிர்வாத் சக்கி ஆட்டா (₹75/kg)**: 100% தூய முழு கோதுமை, மென்மையான சப்பாத்திக்கு சிறந்தது.\n"
                "• **ஹோல் வீட் மாவு (₹65/kg)**: தினசரி சப்பாத்தி மற்றும் பூரிக்கு சிறந்த சிக்கனமான தேர்வு.\n"
            )
        elif "sugar" in query_lower or "sakkarai" in query_lower:
            p1 = db.query(models.Product).filter(models.Product.name.ilike("%refined sugar%")).first()
            p2 = db.query(models.Product).filter(models.Product.name.ilike("%nattu sakkarai%")).first()
            comp_text = (
                "⚖️ **வெள்ளை சர்க்கரை vs நாட்டுச் சர்க்கரை (Sugar Comparison)**:\n\n"
                "• **தூய வெள்ளை சர்க்கரை (₹44/kg)**: இனிப்புகள், டீ மற்றும் காபிக்கு துல்லியமான இனிப்பு தரும்.\n"
                "• **ஆர்கானிக் நாட்டுச் சர்க்கரை (₹72/kg)**: இரும்புச்சத்து நிறைந்த ஆரோக்கியமான இயற்கை இனிப்பு, குழந்தைகளுக்கு மிகவும் நல்லது.\n"
            )
        else:
            # Generic comparison between top matched items
            matched = search_database_products(query_lower, db, history, limit=2)
            if len(matched) >= 2:
                p1, p2 = matched[0], matched[1]
                comp_text = f"⚖️ **{p1.name} (₹{p1.price:.0f}) vs {p2.name} (₹{p2.price:.0f}) Comparison**:\n\nBoth products are active in our catalog with fresh stock for doorstep delivery!"

        if p1 or p2:
            prods = [to_chat_product_item(p) for p in [p1, p2] if p]
            return ChatResponse(
                reply=comp_text,
                products=prods,
                suggestions=["Add to cart", "Rice varieties", "Today's Offers"]
            )

    # 4. CATALOG / PRODUCT LIST QUERY ("product list", "show products", "enna items irukku")
    is_catalog_query = bool(
        re.search(r"\b(product list|products list|list of products|show products|all products|show all products|store items|items list|groceries list|சரக்கு பட்டியல்|பொருட்கள் பட்டியல்|enna enna items|enna items irukku|available products|items kattunga|products kattunga)\b", query_lower) or
        (re.search(r"\b(list|catalog|items|products)\b", query_lower) and re.search(r"\b(send|kattunga|sollunga|show|give|all|enna)\b", query_lower))
    )

    if is_catalog_query:
        staple_terms = ['rice', 'dal', 'atta', 'oil', 'milk', 'halwa', 'soap', 'masala']
        catalog_products = []
        seen_ids = set()

        for term in staple_terms:
            p = db.query(models.Product).options(joinedload(models.Product.category)).filter(
                models.Product.status == "active",
                models.Product.stock_quantity > 0,
                or_(
                    models.Product.name.ilike(f"%{term}%"),
                    models.Product.name_ta.ilike(f"%{term}%"),
                    models.Product.category.has(models.Category.name.ilike(f"%{term}%"))
                )
            ).order_by(desc(models.Product.stock_quantity)).first()
            if p and p.id not in seen_ids:
                seen_ids.add(p.id)
                catalog_products.append(p)

        if len(catalog_products) < 6:
            more_prods = db.query(models.Product).options(joinedload(models.Product.category)).filter(
                models.Product.status == "active",
                models.Product.stock_quantity > 0
            ).order_by(desc(models.Product.stock_quantity)).limit(8).all()
            for p in more_prods:
                if p.id not in seen_ids:
                    seen_ids.add(p.id)
                    catalog_products.append(p)

        if is_tanglish:
            reply = (
                f"🛒 **{store_name} - கிடைக்கும் முக்கிய மளிகைப் பொருட்கள் (Product Catalog)**:\n\n"
                f"🌾 **அரிசி & தானியங்கள்**: பொன்னி புழுங்கல் அரிசி (₹68/kg), பிரீமியம் பாசுமதி (₹130/kg), கோதுமை மாவு\n"
                f"🥣 **பருப்பு வகைகள்**: ஆர்கானிக் துவரம்பருப்பு (₹160/kg), உளுத்தம்பருப்பு (₹160/kg)\n"
                f"🥛 **பால் & நெய்**: ஆவின் பசும்பால் (₹32), ஆவின் தூய பசு நெய் (₹620), பன்னீர் (₹125), வெண்ணெய்\n"
                f"🛢️ **சமையல் எண்ணெய்**: இதயம் நல்லெண்ணெய் (₹280/L), சன்ஃப்ளவர் ஆயில்\n"
                f"🌶️ **மசாலா பொடிகள்**: சக்தி சாம்பார் பொடி (₹65), ஆச்சி மஞ்சள் தூள் (₹45)\n"
                f"🍪 **ஸ்நாக்ஸ் & இனிப்புகள்**: நெல்லை கோதுமை அல்வா (₹220), கை முறுக்கு (₹85), சிப்ஸ், குக்கீஸ்\n"
                f"☕ **டீ & காபி**: நரசுஸ் உதயம் காபி தூள் (₹160), தாஜ்மஹால் டீ (₹170)\n"
                f"🧼 **பர்சனல் & கிளீனிங்**: மெடிமிக்ஸ் சோப் (₹42), டாபர் டூத்பேஸ்ட், சர்ப் எக்செல், விம் ஜெல்\n"
                f"🍎 **பழங்கள் & காய்கறிகள்**: நாட்டு வாழைப்பழம், தக்காளி, ஆப்பிள்\n\n"
                f"✨ **எப்படி ஆர்டர் செய்வது?**\n"
                f"எந்தப் பொருளின் பெயரைக் கேட்டாலும் (எ.கா: *'Rice price enna?'*, *'Halwa irukka?'*, *'Do you have milk?'*) அதன் விலை, இருப்பு மற்றும் 'Add to Cart' கார்டு உடனே தோன்றும்!"
            )
        else:
            reply = (
                f"🛒 **{store_name} - Available Grocery Catalog**:\n\n"
                f"🌾 **Rice & Grains**: Ponni Boiled Rice (₹68/kg), Premium Basmati (₹130/kg), Chakki Atta\n"
                f"🥣 **Pulses & Dals**: Organic Toor Dal (₹160/kg), Whole Urad Dal (₹160/kg)\n"
                f"🥛 **Dairy & Ghee**: Aavin Fresh Milk (₹32), Aavin Cow Ghee (₹620), Fresh Paneer (₹125), Butter\n"
                f"🛢️ **Cooking Oils**: Idhayam Gingelly Sesame Oil (₹280/L)\n"
                f"🌶️ **Spices & Masala**: Sakthi Sambar Powder (₹65), Aachi Turmeric Powder (₹45)\n"
                f"🍪 **Snacks & Sweets**: Famous Nellai Halwa (₹220), Traditional Murukku (₹85), Chips, Cookies\n"
                f"☕ **Beverages**: Narasu's Filter Coffee (₹160), Taj Mahal Tea (₹170)\n"
                f"🧼 **Personal & Cleaning**: Medimix Soap (₹42), Dabur Toothpaste, Surf Excel, Vim Gel\n"
                f"🍎 **Fresh Fruits & Veg**: Bananas, Country Tomatoes, Apples\n\n"
                f"✨ **How to Order:**\n"
                f"Ask me about any grocery item (e.g. *'Rice price'*, *'Do you have milk?'*, *'Halwa'*), and I will show live prices, stock, and direct Add-to-Cart buttons below!"
            )

        prod_cards = [to_chat_product_item(p) for p in catalog_products[:8]]
        return ChatResponse(
            reply=reply,
            products=prod_cards,
            suggestions=["Rice varieties", "Cooking Oils", "Dairy & Milk", "Snacks & Sweets", "Today's Offers"],
            actions=[ChatAction(type="NAVIGATE", label="Explore All Categories", url="/categories")]
        )

    # 5. ADD TO CART QUERY ("add 2 kg rice to cart", "enakku 2 kg toor dal venum")
    is_add_cart = (
        re.search(r"\b(add|panni thanga|venum|vaanga|buy|kudunga|vanganum)\b", query_lower) and
        re.search(r"\b(cart|vandi|order|kilo|kg|packet|pack|litre)\b", query_lower)
    ) or re.search(r"\badd\b.*\bto cart\b", query_lower)

    if is_add_cart:
        target_prod = resolve_context_product(query_lower, history, db)
        if not target_prod:
            target_prod = db.query(models.Product).filter(models.Product.status == "active", models.Product.stock_quantity > 0).first()

        if target_prod:
            qty = extract_quantity(query_lower)
            if target_prod.stock_quantity <= 0:
                out_msg = f"மன்னிக்கவும், **{target_prod.name}** தற்போது கையிருப்பில் இல்லை (Out of stock)." if is_tanglish else f"Sorry, **{target_prod.name}** is currently out of stock."
                return ChatResponse(reply=out_msg)

            actual_qty = min(qty, target_prod.stock_quantity)
            eff_price = target_prod.discount_price if target_prod.discount_price else target_prod.price
            total_val = eff_price * actual_qty

            if current_user:
                existing_cart = db.query(models.Cart).filter(
                    models.Cart.user_id == current_user.id,
                    models.Cart.product_id == target_prod.id
                ).first()
                if existing_cart:
                    existing_cart.quantity += actual_qty
                else:
                    db.add(models.Cart(user_id=current_user.id, product_id=target_prod.id, quantity=actual_qty))
                db.commit()

            if is_tanglish:
                reply = (
                    f"✅ **{target_prod.name}** ({actual_qty} {target_prod.unit}) உங்கள் கார்ட்டில் சேர்க்கப்பட்டது!\n\n"
                    f"• **விலை:** ₹{eff_price:.2f} per {target_prod.unit}\n"
                    f"• **மொத்த மதிப்பு:** ₹{total_val:.2f}\n\n"
                    f"கார்ட்டை சரிபார்க்க கீழே உள்ள 'Go to Cart' பட்டனை அழுத்தவும்."
                )
            else:
                reply = (
                    f"✅ Added **{actual_qty} {target_prod.unit}** of **{target_prod.name}** to your shopping cart!\n\n"
                    f"• **Price:** ₹{eff_price:.2f} / {target_prod.unit}\n"
                    f"• **Total Value:** ₹{total_val:.2f}\n\n"
                    f"You can view your cart or proceed to checkout below:"
                )

            action = ChatAction(
                type="ADD_TO_CART",
                product_id=target_prod.id,
                quantity=actual_qty,
                product_name=target_prod.name,
                price=eff_price,
                label="Go to Cart",
                url="/cart"
            )

            return ChatResponse(
                reply=reply,
                products=[to_chat_product_item(target_prod)],
                actions=[action],
                suggestions=["Go to Cart", "Product list", "Today's Offers"]
            )

    # 6. CART STATUS INQUIRY
    if re.search(r"\b(cart|vandi)\b", query_lower) and re.search(r"\b(status|total|enna|show|view|check|items|irukku|iruku)\b", query_lower):
        if not current_user:
            msg = (
                "🛒 உங்கள் கார்ட்டை பார்க்க தயவுசெய்து முதலில் லாகின் (Login) செய்யவும்."
                if is_tanglish else
                "🛒 Please log in to view your current live shopping cart."
            )
            return ChatResponse(reply=msg, actions=[ChatAction(type="NAVIGATE", label="Log In", url="/login")])

        if not context["user_cart"]:
            msg = (
                "🛒 உங்கள் கார்ட் தற்போது காலியாக உள்ளது. உங்களுக்குத் தேவையான மளிகைப் பொருட்களை கார்ட்டில் சேர்க்கலாம்!"
                if is_tanglish else
                "🛒 Your shopping cart is currently empty. Browse our catalog to add fresh groceries!"
            )
            return ChatResponse(reply=msg, actions=[ChatAction(type="NAVIGATE", label="Explore Products", url="/products")])

        cart_lines = [f"• **{ci['name']}** x {ci['quantity']} {ci['unit']} = ₹{ci['subtotal']:.2f}" for ci in context["user_cart"]]
        cart_str = "\n".join(cart_lines)

        if is_tanglish:
            reply = (
                f"🛒 **உங்கள் கார்ட் விவரங்கள் (Shopping Cart)**:\n\n"
                f"{cart_str}\n\n"
                f"• **கார்ட் மொத்த மதிப்பு:** **₹{context['cart_total']:.2f}**\n\n"
                f"ஆர்டர் செய்ய 'Go to Cart' பட்டனை அழுத்தவும்."
            )
        else:
            reply = (
                f"🛒 **Your Shopping Cart Summary**:\n\n"
                f"{cart_str}\n\n"
                f"• **Cart Subtotal:** **₹{context['cart_total']:.2f}**\n\n"
                f"Click below to proceed to checkout:"
            )

        return ChatResponse(reply=reply, actions=[ChatAction(type="NAVIGATE", label="Go to Cart", url="/cart")])

    # 7. ORDER TRACKING & STATUS (Guest vs Authenticated)
    if re.search(r"\b(order|status|track|delivery status|ord\d+|tracking|ஆர்டர்)\b", query_lower) and not re.search(r"\b(cancel|cancellation|refund|return|மாற்ற|ரத்து)\b", query_lower):
        if not current_user:
            msg = (
                "📦 உங்கள் ஆர்டர் நிலையை (Order Status) அறிய தயவுசெய்து லாகின் (Login) செய்யவும்."
                if is_tanglish else
                "📦 Please log in to track your live grocery order status."
            )
            return ChatResponse(reply=msg, actions=[ChatAction(type="NAVIGATE", label="Log In", url="/login")])

        orders = db.query(models.Order).options(
            joinedload(models.Order.items).joinedload(models.OrderItem.product)
        ).filter(models.Order.user_id == current_user.id).order_by(models.Order.created_at.desc()).all()

        if not orders:
            msg = (
                "நீங்கள் இதுவரை எந்த ஆர்டரும் செய்யவில்லை. புதிய மளிகைப் பொருட்களை உடனடியாக ஆர்டர் செய்யலாம்!"
                if is_tanglish else
                "You don't have any past orders yet. Start shopping to place your first order!"
            )
            return ChatResponse(reply=msg, actions=[ChatAction(type="NAVIGATE", label="Start Shopping", url="/products")])

        match_ord = re.search(r"\b(?:ord)?(\d+)\b", query_lower)
        target_order = None
        if match_ord:
            num_val = match_ord.group(1)
            target_order = next((o for o in orders if str(o.id) == num_val or f"ORD{o.id:04d}".lower() == f"ord{num_val.zfill(4)}".lower()), None)

        if not target_order:
            target_order = orders[0]

        items_summary = [f"{it.product.name if it.product else 'Item'} ({it.quantity})" for it in target_order.items]
        ord_code = f"ORD{target_order.id:04d}"
        ord_dto = ChatOrderItem(
            id=target_order.id,
            order_id=ord_code,
            created_at=target_order.created_at.strftime("%B %d, %Y") if target_order.created_at else "",
            status=target_order.status,
            final_amount=target_order.final_amount,
            estimated_delivery_time=target_order.estimated_delivery_time or "1 - 2 Hours",
            items_count=len(target_order.items),
            items_summary=items_summary
        )

        if is_tanglish:
            reply = (
                f"📦 **ஆர்டர் நிலை: #{ord_code}**\n\n"
                f"• **தற்போதைய நிலை:** **{target_order.status}**\n"
                f"• **பொருட்கள்:** {', '.join(items_summary[:3])}\n"
                f"• **மொத்த பில்:** **₹{target_order.final_amount:.2f}**\n"
                f"• **எதிர்பார்க்கப்படும் நேரம்:** {target_order.estimated_delivery_time or '1 - 2 Hours'}\n\n"
                f"கீழே உள்ள கார்டில் முழு ட்ராக்கிங் விவரங்களைக் காணலாம்:"
            )
        else:
            reply = (
                f"📦 **Order Tracking: #{ord_code}**\n\n"
                f"• **Current Status:** **{target_order.status}**\n"
                f"• **Items:** {', '.join(items_summary[:3])}\n"
                f"• **Total Bill:** **₹{target_order.final_amount:.2f}**\n"
                f"• **Estimated Delivery:** {target_order.estimated_delivery_time or '1 - 2 Hours'}\n\n"
                f"Track live updates in the card below:"
            )

        return ChatResponse(
            reply=reply,
            orders=[ord_dto],
            actions=[ChatAction(type="TRACK_ORDER", label="View Full Order History", url="/order-history")]
        )

    # 8. OFFERS & COUPONS ("today offers", "discounts", "coupon code")
    if re.search(r"\b(offer|offers|coupon|coupons|discount|discounts|deal|deals|promo|தள்ளுபடி|சலுகை)\b", query_lower):
        coupons = db.query(models.Coupon).filter(models.Coupon.is_active == True).all()
        c_lines = []
        for c in coupons:
            dtype = f"{c.percentage_discount}% off" if c.discount_type == "percentage" else f"₹{c.fixed_amount_discount} off"
            c_lines.append(f"• **{c.code}**: {dtype} (Min purchase: ₹{c.min_order_amount})")

        c_text = "\n".join(c_lines) if c_lines else "• **WELCOME10**: 10% instant discount on your first order!"

        disc_prods = db.query(models.Product).options(joinedload(models.Product.category)).filter(
            models.Product.status == "active",
            models.Product.discount_price.isnot(None),
            models.Product.discount_price < models.Product.price
        ).limit(6).all()

        p_items = [to_chat_product_item(p) for p in disc_prods]

        if is_tanglish:
            reply = (
                f"🎉 **இன்றைய சிறப்பு தள்ளுபடி சலுகைகள் & கூப்பன்கள் (Today's Offers)**:\n\n"
                f"**கூப்பன் குறியீடுகள் (Coupon Codes)**:\n{c_text}\n\n"
                f"தள்ளுபடியில் கிடைக்கும் முக்கியப் பொருட்களை கீழே பார்க்கலாம்:"
            )
        else:
            reply = (
                f"🎉 **Today's Special Offers, Discounts & Coupons**:\n\n"
                f"**Active Coupon Codes**:\n{c_text}\n\n"
                f"Check out our handpicked discounted groceries below:"
            )

        return ChatResponse(
            reply=reply,
            products=p_items,
            suggestions=["Rice price", "Cooking Oils", "Snacks & Sweets", "Product list"],
            actions=[ChatAction(type="NAVIGATE", label="Browse All Offers", url="/products")]
        )

    # 9. STORE LOCATION, TIMINGS, DELIVERY, PAYMENT & CONTACT
    if re.search(r"\b(where do you deliver|delivery area|delivery areas|delivery location|areas|எந்த ஊர்|எங்கு டெலிவரி)\b", query_lower) or \
       (re.search(r"\b(deliver|delivery)\b", query_lower) and re.search(r"\b(where|area|places|town|city)\b", query_lower)):
        reply = (
            f"🚚 **{store_name} டெலிவரி செய்யப்படும் பகுதிகள் (Delivery Coverage)**:\n\n"
            f"• **முதன்மை பகுதிகள்**: அவினாசிபாளையம் (Avinashipalayam), தாராபுரம் ரோடு, பொங்கலூர் (Pongalur), குண்டடம் (Kundadam), மற்றும் திருப்பூர் சுற்றுவட்டாரங்கள்.\n"
            f"• **டெலிவரி வேகம்**: ஆர்டர் செய்த **1 முதல் 2 மணி நேரத்திற்குள்** விரைவாக வீடு தேடி வரும்!\n"
            f"• **டெலிவரி கட்டணம்**: அவினாசிபாளையம் உள்ளூர் ஆர்டர்களுக்கு **இலவச டெலிவரி (Free Delivery)**!\n\n"
            f"உங்களுக்கு தேவையான மளிகைப் பொருட்களை இப்போதே ஆன்லைனில் ஆர்டர் செய்யலாம்."
            if is_tanglish else
            f"🚚 **{store_name} Delivery Areas & Coverage**:\n\n"
            f"• **Coverage Areas**: Fast delivery across Avinashipalayam, Dharapuram Main Road, Pongalur, Kundadam, and surrounding Tiruppur rural/town areas.\n"
            f"• **Delivery Speed**: Direct dispatch within **1 to 2 hours**!\n"
            f"• **Delivery Charges**: **Free Delivery** for local orders across Avinashipalayam!\n\n"
            f"You can order online anytime 24/7!"
        )
        return ChatResponse(reply=reply, suggestions=["Delivery charge evlo?", "Store timings", "Product list"])

    if re.search(r"\b(where|address|location|enga|irukku|dharapuram|avinashipalayam|tiruppur|முகவரி|இடம்|phone|contact|number)\b", query_lower):
        reply = (
            f"📍 **{store_name} இருப்பிடம் (Store Address)**:\n\n"
            f"• **முகவரி**: {store_address}\n"
            f"• **அடையாளம்**: தாராபுரம் மெயின் ரோடு, அவினாசிபாளையம் பஸ் நிறுத்தம் அருகில், திருப்பூர் மாவட்டம் - 641654.\n"
            f"• **தொடர்பு எண்**: {store_phone} / WhatsApp: {store_whatsapp}\n\n"
            f"நேரில் வந்து வாங்கவும் அல்லது எங்கள் ஆப் மூலம் ஹோம் டெலிவரி பெறவும் அன்புடன் வரவேற்கிறோம்!"
            if is_tanglish else
            f"📍 **{store_name} Location & Address**:\n\n"
            f"• **Address**: {store_address}\n"
            f"• **Landmark**: Dharapuram Main Road, near Avinashipalayam Bus Stop, Tiruppur - 641654.\n"
            f"• **Helpline**: {store_phone} (WhatsApp: {store_whatsapp})\n\n"
            f"Visit our supermarket or order online for fast doorstep delivery!"
        )
        return ChatResponse(
            reply=reply,
            suggestions=["Store timings", "Delivery charges", "Product list"],
            actions=[ChatAction(type="CONTACT_STORE", label="Call Store", url=f"tel:{store_phone}")]
        )

    if re.search(r"\b(timing|timings|time|hours|open|close|neram|thirakkum|moodum)\b", query_lower):
        reply = (
            f"⏰ **கடை செயல்படும் நேரம் (Store Timings)**:\n\n"
            f"• **நேரம்**: **{store_hours}**\n"
            f"• வாரத்தின் 7 நாட்களும் (திங்கள் முதல் ஞாயிறு வரை) கடை தொடர்ந்து செயல்படும்.\n"
            f"• ஆன்லைன் இணையதளத்தில் 24x7 எப்போது வேண்டுமானாலும் ஆர்டர் செய்யலாம்!"
            if is_tanglish else
            f"⏰ **Store Business Hours**:\n\n"
            f"• **Hours**: **{store_hours}**\n"
            f"• Open all 7 days a week (Monday through Sunday).\n"
            f"• Online website orders can be placed 24/7!"
        )
        return ChatResponse(reply=reply, suggestions=["Store address", "Delivery details", "Product list"])

    if re.search(r"\b(delivery|deliver|doorstep|charge|free delivery|டெலிவரி)\b", query_lower):
        fee_str = "இலவச டெலிவரி (Free Delivery)" if context["delivery_fee"] == 0 else f"₹{context['delivery_fee']:.0f}"
        reply = (
            f"🚚 **வீட்டு டெலிவரி விவரங்கள் (Delivery Service)**:\n\n"
            f"• **டெலிவரி கட்டணம்**: **{fee_str}** அவினாசிபாளையம் மற்றும் சுற்றுவட்டாரப் பகுதிகளுக்கு!\n"
            f"• **டெலிவரி நேரம்**: ஆர்டர் செய்த **1 முதல் 2 மணி நேரத்திற்குள்** விரைவாக உங்கள் வீடு தேடி வரும்.\n"
            f"• **பணம் செலுத்துதல்**: Cash on Delivery (COD) அல்லது Google Pay / PhonePe QR மூலம் செலுத்தலாம்."
            if is_tanglish else
            f"🚚 **Doorstep Delivery Details**:\n\n"
            f"• **Delivery Fee**: **{fee_str}** for local delivery across Avinashipalayam.\n"
            f"• **Speed**: Fast dispatch within **1 to 2 hours** of ordering.\n"
            f"• **Payment**: Cash on Delivery (COD) or UPI QR scanning at doorstep."
        )
        return ChatResponse(reply=reply, suggestions=["Product list", "Store timings", "Today's Offers"])

    if re.search(r"\b(cancel|cancellation|refund|return|மாற்ற|ரத்து|பணம் திரும்ப)\b", query_lower):
        reply = (
            f"🔄 **ஆர்டர் ரத்து & பணம் திரும்பப் பெறுதல் கொள்கை (Cancellation & Refund Policy)**:\n\n"
            f"1. **ஆர்டர் ரத்து (Order Cancellation)**: உங்கள் ஆர்டர் டெலிவரிக்கு புறப்படுவதற்கு (Before dispatch) முன்பு எளிதாக ரத்து செய்யலாம். ஆப் மூலமாகவோ அல்லது **{store_phone}** என்ற எண்ணிற்கு அழைத்தோ உடனடியாக ரத்து செய்யலாம்.\n"
            f"2. **100% உடனடி ரீஃபண்ட் (Instant Refund)**: ஆன்லைன் UPI அல்லது கார்டு மூலம் செலுத்திய தொகை 100% உடனடியாக உங்கள் கணக்கிற்கு ரீஃபண்ட் செய்யப்படும்.\n"
            f"3. **வாசலிலேயே மாற்றித் தருதல் (Doorstep Replacement)**: ஏதேனும் பொருள் சேதமடைந்திருந்தாலோ அல்லது தரம் சரியில்லாவிட்டாலோ உடனடியாக மாற்றித் தரப்படும் அல்லது முழுப் பணம் திரும்பத் தரப்படும்."
            if is_tanglish else
            f"🔄 **Order Cancellation & Refund Policy**:\n\n"
            f"1. **Easy Cancellation**: You can cancel your order anytime before it is dispatched for delivery directly through the website or by calling our store helpline at **{store_phone}**.\n"
            f"2. **100% Instant Refund**: For prepaid UPI or card orders, 100% refund is processed immediately to your original payment method with zero penalty.\n"
            f"3. **Doorstep Replacement**: If any delivered item is damaged or does not meet freshness standards, we provide immediate replacement or full refund on the spot."
        )
        return ChatResponse(reply=reply, suggestions=["My order status enna?", "Store helpline", "Today's Offers"])

    if re.search(r"\b(payment|pay|cod|gpay|phonepe|upi|card|udhar|kadan|பணம்)\b", query_lower):
        reply = (
            f"💳 **பணம் செலுத்தும் முறைகள் (Payment Options)**:\n\n"
            f"1. **Cash on Delivery (COD)**: பொருட்கள் கைக்கு வந்ததும் ரொக்கமாகக் கொடுக்கலாம்.\n"
            f"2. **UPI Payments**: Google Pay, PhonePe, Paytm, BHIM QR ஸ்கேன் செய்யலாம்.\n"
            f"3. **Cards**: டெபிட் / கிரெடிட் கார்டுகள் ஏற்றுக்கொள்ளப்படும்.\n"
            f"4. **Udhar Khata (Customer Credit)**: வாடிக்கையாளர் மாதாந்திர வரவு கணக்கு முறை வசதியும் உண்டு!"
            if is_tanglish else
            f"💳 **Accepted Payment Methods**:\n\n"
            f"1. **Cash on Delivery (COD)**: Pay cash upon delivery.\n"
            f"2. **UPI QR**: Google Pay, PhonePe, Paytm QR code accepted at doorstep.\n"
            f"3. **Cards**: Visa, Mastercard, RuPay debit and credit cards.\n"
            f"4. **Monthly Credit (Udhar Khata)**: Available for verified regular customers."
        )
        return ChatResponse(reply=reply, suggestions=["Product list", "Delivery details", "Today's Offers"])

    # 10. NON-GROCERY PRODUCT INQUIRIES (Laptops, Mobiles, TVs, Clothes)
    if re.search(r"\b(laptop|laptops|mobile|phone|tv|television|camera|clothes|shoes|dress)\b", query_lower):
        reply = (
            f"மன்னிக்கவும்! **'{raw_query}'** என்பது குறித்த தகவல் தற்போது எங்கள் ஸ்டோரில் நேரடியாகக் கிடைக்கவில்லை.\n\n"
            f"நாங்கள் **{store_name}** - திருப்பூர் அவினாசிபாளையத்தின் முன்னணி பாரம்பரிய மளிகை மற்றும் பல்பொருள் அங்காடி (Grocery Supermarket). "
            f"எங்களிடம் உயர்தர அரிசி, பருப்பு, ஆவின் பால், நெய், சமையல் எண்ணெய், மசாலா பொடிகள், ஸ்நாக்ஸ் மற்றும் வீட்டு உபயோகப் பொருட்கள் சிறந்த விலையில் கிடைக்கின்றன!\n\n"
            f"எங்கள் ஸ்டோரில் கிடைக்கும் சில முக்கிய மளிகைப் பொருட்களை கீழே பார்க்கலாம்:"
            if is_tanglish else
            f"Sorry, information is currently not available for **'{raw_query}'** in our store catalog.\n\n"
            f"We are **{store_name}**, a specialized grocery supermarket in Tiruppur. We carry premium rice, dals, cooking oils, fresh milk, spices, snacks, and daily household essentials!\n\n"
            f"Check out our daily grocery staples below:"
        )
        featured = db.query(models.Product).options(joinedload(models.Product.category)).filter(
            models.Product.status == "active",
            models.Product.stock_quantity > 0
        ).order_by(desc(models.Product.stock_quantity)).limit(4).all()
        return ChatResponse(
            reply=reply,
            products=[to_chat_product_item(p) for p in featured],
            suggestions=["Rice varieties", "Milk & Dairy", "Today's Offers", "Product list"]
        )

    # 11. DYNAMIC PRODUCT SEARCH BY NAME, BRAND, OR KEYWORD
    matched_prods = search_database_products(raw_query, db, history, limit=8)

    if matched_prods:
        prod_cards = [to_chat_product_item(p) for p in matched_prods]

        if len(matched_prods) == 1:
            p = matched_prods[0]
            eff_price = p.discount_price if p.discount_price else p.price
            is_instock = p.stock_quantity > 0
            stock_str = f"இருப்பு உள்ளது ({p.stock_quantity} {p.unit})" if is_instock else "தற்போது கையிருப்பில் இல்லை"
            stock_str_en = f"In Stock ({p.stock_quantity} {p.unit})" if is_instock else "Currently Out of Stock"

            disc_line = f" (அசல் விலை: ~~₹{p.price:.0f}~~)" if p.discount_price and p.discount_price < p.price else ""
            disc_line_en = f" (MRP: ~~₹{p.price:.0f}~~)" if p.discount_price and p.discount_price < p.price else ""

            # Check if out of stock, add alternatives
            alt_text = ""
            if not is_instock:
                alts = db.query(models.Product).filter(
                    models.Product.category_id == p.category_id,
                    models.Product.id != p.id,
                    models.Product.stock_quantity > 0
                ).limit(2).all()
                if alts:
                    alt_names = ", ".join([f"**{a.name}** (₹{a.discount_price or a.price:.0f})" for a in alts])
                    alt_text = f"\n\n💡 **மாற்றுப் பரிந்துரை (Alternative):** {alt_names} தற்போது கையிருப்பில் உள்ளன!"

            if is_tanglish:
                reply = (
                    f"🌾 **{p.name}** {p.name_ta or ''}\n\n"
                    f"• **விலை:** **₹{eff_price:.2f} per {p.unit}**{disc_line}\n"
                    f"• **பிராண்ட்:** {p.brand or 'Nellai Special'}\n"
                    f"• **இருப்பு நிலை:** **{stock_str}**\n"
                    f"• **டெலிவரி:** 1-2 மணி நேரத்திற்குள் வீடு தேடி வரும்!\n\n"
                    f"நேரடியாக கார்ட்டில் சேர்க்க கீழே உள்ள கார்டில் **'Add to Cart'** பட்டனை அழுத்தவும்:{alt_text}"
                )
            else:
                reply = (
                    f"🌾 **{p.name}** {p.name_ta or ''}\n\n"
                    f"• **Price:** **₹{eff_price:.2f} / {p.unit}**{disc_line_en}\n"
                    f"• **Brand:** {p.brand or 'Nellai Special'}\n"
                    f"• **Availability:** **{stock_str_en}**\n"
                    f"• **Delivery:** Within 1-2 hours to your doorstep!\n\n"
                    f"Click **'Add to Cart'** on the card below to order directly:{alt_text}"
                )
        else:
            prod_lines = []
            for p in matched_prods[:5]:
                eff = p.discount_price if p.discount_price else p.price
                stk = f"{p.stock_quantity} {p.unit} stock" if p.stock_quantity > 0 else "Out of stock"
                if is_tanglish:
                    prod_lines.append(f"• **{p.name}** ({p.name_ta or ''}) - விலை: **₹{eff:.0f}/{p.unit}** [{stk}]")
                else:
                    prod_lines.append(f"• **{p.name}** ({p.name_ta or ''}) - Price: **₹{eff:.0f}/{p.unit}** [{stk}]")
            prod_list_str = "\n".join(prod_lines)

            if is_tanglish:
                reply = (
                    f"🛒 **{store_name}-ல் நீங்கள் கேட்ட பொருட்கள் கிடைக்கின்றன ({len(matched_prods)} வகைகள்)**:\n\n"
                    f"{prod_list_str}\n\n"
                    f"தேவையான பொருளை கார்ட்டில் சேர்க்க கீழே உள்ள கார்டுகளில் உள்ள **'Add to Cart'** பட்டனை அழுத்தவும்:"
                )
            else:
                reply = (
                    f"🛒 **Found {len(matched_prods)} matching products at {store_name}**:\n\n"
                    f"{prod_list_str}\n\n"
                    f"Click **'Add to Cart'** on any card below to add it directly to your shopping bag:"
                )

        return ChatResponse(
            reply=reply,
            products=prod_cards,
            suggestions=["Product list காட்டுங்க", "Today's Offers", "Delivery charge evlo"]
        )

    # 12. GREETINGS & CASUAL HELLO
    if re.search(r"\b(hi|hello|hey|vanakkam|namaste|good morning|good evening|who are you|yaar nee)\b", query_lower) and len(query_lower.split()) <= 4:
        uname = f" {current_user.name}" if current_user else ""
        if is_tanglish:
            reply = (
                f"வணக்கம்{uname}! நான் **Sakthi AI Assistant** - உங்கள் {store_name} உதவியாளர்.\n\n"
                f"உங்களுக்குத் தேவையான எந்த ஒரு மளிகைப் பொருள், விலை, இன்றைய சலுகைகள், அல்லது சமையல் குறிப்புகள் குறித்து என்னிடம் தாராளமாகக் கேட்கலாம்!"
            )
        else:
            reply = (
                f"Hello{uname}! I am **Sakthi AI Assistant**, your personal grocery shopping assistant for {store_name}.\n\n"
                f"How can I help you today? Feel free to ask about any product, prices, active discounts, or recipes!"
            )
        return ChatResponse(
            reply=reply,
            suggestions=["Product list காட்டுங்க", "Rice price enna?", "Do you have milk?", "Today's Offers"]
        )

    # 13. POLITE FALLBACK (When user asks for something not in the store)
    featured = db.query(models.Product).options(joinedload(models.Product.category)).filter(
        models.Product.status == "active",
        models.Product.stock_quantity > 0
    ).order_by(desc(models.Product.stock_quantity)).limit(4).all()

    feat_items = [to_chat_product_item(p) for p in featured]

    if is_tanglish:
        reply = (
            f"மன்னிக்கவும்! **'{raw_query}'** என்பது குறித்த தகவல் தற்போது எங்கள் ஸ்டோரில் நேரடியாகக் கிடைக்கவில்லை.\n\n"
            f"ஆனால் எங்கள் **{store_name}**-ல் அனைத்து விதமான உயர்தர மளிகைப் பொருட்கள் (அரிசி, பருப்பு, சமையல் எண்ணெய், ஆவின் பால், நெய், மசாலா பொடிகள், ஸ்நாக்ஸ், மற்றும் காய்கறிகள்) சிறந்த விலையில் கிடைக்கின்றன!\n\n"
            f"எங்கள் ஸ்டோரில் கிடைக்கும் சில முக்கியப் பொருட்களை கீழே பார்க்கலாம்:"
        )
    else:
        reply = (
            f"Sorry, information is currently not available for **'{raw_query}'** in our store catalog.\n\n"
            f"At **{store_name}**, we carry premium groceries including Daily Rice, Dals, Cooking Oils, Fresh Dairy & Milk, Spices, Snacks, and Household essentials!\n\n"
            f"Check out some of our popular staples below:"
        )

    return ChatResponse(
        reply=reply,
        products=feat_items,
        suggestions=["Product list காட்டுங்க", "Rice varieties", "Today's Offers", "Delivery details"]
    )

# ----------------- MAIN API ENDPOINT -----------------

@router.post("", response_model=ChatResponse)
def chat_with_sakthi_ai(
    chat_in: ChatRequest,
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Main Dynamic AI Chatbot Endpoint:
    - Accepts any user-defined free-text question.
    - Understands Tamil, English, and Tanglish and replies in the same language.
    - Maintains multi-turn conversation context and handles follow-ups.
    - Real-time product search across database: returns interactive Product Cards.
    - Integrates Google Gemini LLM using backend GEMINI_API_KEY when configured.
    - Grounded in real website database entities (products, prices, stock, cart, orders, coupons, policies).
    - Intelligent contextual dynamic fallback when Gemini API key is absent.
    """
    raw_query = chat_in.message.strip()
    if not raw_query:
        raise HTTPException(status_code=400, detail="Chat message cannot be empty")

    # 1. Resolve User
    current_user = get_current_user_from_header(request, db)
    if not current_user and chat_in.userId:
        try:
            uid = int(chat_in.userId)
            current_user = db.query(models.User).filter(models.User.id == uid, models.User.is_active == True).first()
        except Exception:
            pass

    # 2. Build live website data context
    context = build_store_context(db, current_user)
    lang = detect_language(raw_query)

    # 3. Call Gemini LLM if API Key is configured
    history = chat_in.history or []
    llm_reply = call_gemini_api(raw_query, history, context, lang)

    if llm_reply:
        matched_prods = search_database_products(raw_query, db, history, limit=6)
        cards = [to_chat_product_item(p) for p in matched_prods]

        # Check recipe matching to attach recipe card if applicable
        recipe_card = None
        for dish_k, r_info in SOUTH_INDIAN_RECIPES.items():
            if dish_k in raw_query.lower() or r_info["name_ta"] in raw_query:
                r_res = build_recipe_response(dish_k, r_info, db, lang in ("tamil", "tanglish"), context["store_name"])
                recipe_card = r_res.recipe
                if not cards:
                    cards = r_res.products
                break

        # Check order status to attach order card if applicable
        order_cards = []
        if current_user and re.search(r"\b(order|status|ord\d+|tracking|ஆர்டர்)\b", raw_query.lower()):
            recent_ord = db.query(models.Order).options(
                joinedload(models.Order.items).joinedload(models.OrderItem.product)
            ).filter(models.Order.user_id == current_user.id).order_by(models.Order.created_at.desc()).first()

            if recent_ord:
                items_summary = [f"{it.product.name if it.product else 'Item'} ({it.quantity})" for it in recent_ord.items]
                order_cards.append(
                    ChatOrderItem(
                        id=recent_ord.id,
                        order_id=f"ORD{recent_ord.id:04d}",
                        created_at=recent_ord.created_at.strftime("%B %d, %Y") if recent_ord.created_at else "",
                        status=recent_ord.status,
                        final_amount=recent_ord.final_amount,
                        estimated_delivery_time=recent_ord.estimated_delivery_time or "1 - 2 Hours",
                        items_count=len(recent_ord.items),
                        items_summary=items_summary
                    )
                )

        return ChatResponse(
            reply=llm_reply,
            products=cards,
            orders=order_cards,
            recipe=recipe_card,
            suggestions=["Rice varieties", "Product list", "Today's Offers"]
        )

    # 4. Fallback to Intelligent Dynamic Database Knowledge Engine
    return generate_smart_response(raw_query, history, context, db, current_user)

