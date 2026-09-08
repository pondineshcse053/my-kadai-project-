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
    actions: List[ChatAction] = []
    suggestions: List[str] = []

# ----------------- LANGUAGE & TRANSLATION DICTIONARIES -----------------

TAMIL_TRANSLATIONS = {
    "rice": ["rice", "arisi", "ponni", "basmati", "saadham", "chaval", "அரிசி", "சாப்பாடு", "புழுங்கல்", "பச்சரிசி", "பிரியாணி அரிசி"],
    "sugar": ["sugar", "sakkarai", "seeni", "naattu sakkarai", "சர்க்கரை", "சீனி", "நாட்டுச்சர்க்கரை", "நாட்டு சர்க்கரை", "வெல்லம்", "jaggery"],
    "milk": ["milk", "paal", "dairy", "curd", "thayir", "பால்", "தயிர்", "மோர்", "ஆவின்", "aavin"],
    "atta": ["atta", "aashirvaad", "wheat", "godhumai", "flour", "ஆட்டா", "கோதுமை", "மாவு", "மைதா", "maida"],
    "dal": ["dal", "dhal", "paruppu", "toor", "moong", "urad", "chana", "pigeon", "பருப்பு", "துவரம்பருப்பு", "உளுந்து", "பாசிப்பருப்பு", "துவரை", "கடலைப்பருப்பு"],
    "oil": ["oil", "ennai", "sunflower", "gingelly", "sesame", "ghee", "nei", "idhayam", "எண்ணெய்", "நெய்", "நல்லெண்ணெய்", "தேங்காய் எண்ணெய்", "கடலை எண்ணெய்"],
    "snacks": ["snacks", "snack", "murukku", "chips", "mixture", "biscuit", "sweets", "mittai", "cookie", "ஸ்நாக்ஸ்", "முறுக்கு", "சிப்ஸ்", "மிட்டாய்", "காரச்சேவு"],
    "salt": ["salt", "uppu", "உப்பு", "கல் உப்பு", "தூள் உப்பு"],
    "tea": ["tea", "tea thool", "coffee", "kaapi", "டீ", "தேநீர்", "காபி", "டீத்தூள்", "காபித்தூள்"],
    "soap": ["soap", "sambu", "shampoo", "paste", "toothpaste", "சோப்பு", "ஷாம்பு", "பற்பசை", "சலவை சோப்பு"],
    "vegetables": ["vegetable", "vegetables", "kaikari", "onion", "vengayam", "tomato", "thakkali", "potato", "urulai", "காய்கறி", "வெங்காயம்", "தக்காளி", "உருளைக்கிழங்கு"],
    "fruits": ["fruit", "fruits", "pazham", "banana", "apple", "பழம்", "வாழைப்பழம்", "ஆப்பிள்"],
    "spices": ["spices", "masala", "milagai", "chilli", "turmeric", "manjal", "coriander", "malli", "seeragam", "jeera", "மசாலா", "மிளகாய்", "மஞ்சள்", "சீரகம்", "மிளகு", "கடுகு"]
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

def resolve_context_product(query: str, history: List[ChatHistoryItem], db: Session) -> Optional[models.Product]:
    """Resolves product reference either directly from the query or from conversation history."""
    clean_q = query.lower()
    
    # 1. Direct query matching
    for eng_term, synonyms in TAMIL_TRANSLATIONS.items():
        for syn in synonyms:
            if re.search(rf"\b{re.escape(syn)}\b", clean_q):
                p = db.query(models.Product).options(joinedload(models.Product.category)).filter(
                    models.Product.status == "active",
                    or_(
                        models.Product.name.ilike(f"%{eng_term}%"),
                        models.Product.name_ta.ilike(f"%{syn}%"),
                        models.Product.name.ilike(f"%{syn}%")
                    )
                ).first()
                if p:
                    return p

    # 2. Check history for follow-ups (e.g. "what is its price?", "how much?", "is it in stock?", "add to cart")
    for past_msg in reversed(history[-4:]):
        past_text = past_msg.content.lower()
        for eng_term, synonyms in TAMIL_TRANSLATIONS.items():
            for syn in synonyms:
                if re.search(rf"\b{re.escape(syn)}\b", past_text):
                    p = db.query(models.Product).options(joinedload(models.Product.category)).filter(
                        models.Product.status == "active",
                        or_(
                            models.Product.name.ilike(f"%{eng_term}%"),
                            models.Product.name_ta.ilike(f"%{syn}%"),
                            models.Product.name.ilike(f"%{syn}%")
                        )
                    ).first()
                    if p:
                        return p

    return None

def generate_smart_response(
    query: str,
    history: List[ChatHistoryItem],
    context: Dict[str, Any],
    db: Session,
    current_user: Optional[models.User]
) -> ChatResponse:
    """
    Intelligent dynamic contextual engine that directly queries real database tables
    and understands Tamil, English, and Tanglish without hitting dead-ends.
    """
    raw_query = query.strip()
    query_lower = raw_query.lower()
    lang = detect_language(raw_query)
    is_tamil = (lang == "tamil")
    is_tanglish = (lang in ("tamil", "tanglish"))

    store_name = context["store_name"]
    store_phone = context["store_phone"]
    store_whatsapp = context["store_whatsapp"]
    store_hours = context["store_hours"]
    store_address = context["store_address"]

    # 1. CATALOG / PRODUCT LIST QUERY ("product list send pannu", "show all products", "enna items irukku")
    if re.search(r"\b(product list|list of products|show products|all products|product list send|send pannu|சரக்கு பட்டியல்|பொருட்கள் பட்டியல்|enna enna items|items list|groceries list)\b", query_lower) or \
       (re.search(r"\b(list|catalog|items|products)\b", query_lower) and re.search(r"\b(send|kattunga|sollunga|show|give|all|enna)\b", query_lower)):
        
        # Group top products by category
        categories = db.query(models.Category).filter(models.Category.is_active == True).order_by(models.Category.display_order.asc()).all()
        cat_summaries = []
        featured_prods = []

        for cat in categories[:6]:
            prods = db.query(models.Product).filter(
                models.Product.category_id == cat.id,
                models.Product.status == "active"
            ).order_by(models.Product.stock_quantity.desc()).limit(3).all()

            if prods:
                prod_strs = [f"{p.name} (₹{p.discount_price or p.price:.0f}/{p.unit})" for p in prods]
                cat_summaries.append(f"• **{cat.name}**: {', '.join(prod_strs)}")
                if len(featured_prods) < 4:
                    featured_prods.extend(prods[:2])

        catalog_text = "\n".join(cat_summaries)

        if is_tanglish:
            reply = (
                f"🛒 **{store_name} - கிடைக்கும் முக்கிய மளிகைப் பொருட்கள் (Product Catalog)**:\n\n"
                f"{catalog_text}\n\n"
                f"✨ **எப்படி ஆர்டர் செய்வது?**\n"
                f"எந்தப் பொருளின் விலையை அறியவும் அல்லது கார்ட்டில் சேர்க்கவும் என்னிடம் கேட்கலாம் (உதாரணத்திற்கு: *'Ponni rice price enna?'* அல்லது *'Add 2 kg toor dal to cart'*)."
            )
        else:
            reply = (
                f"🛒 **{store_name} - Available Grocery Catalog**:\n\n"
                f"{catalog_text}\n\n"
                f"✨ **How to Order:**\n"
                f"You can ask me about any product price or stock, or say *'Add 2 kg Ponni Rice to cart'* to order immediately!"
            )

        prod_cards = [
            ChatProductItem(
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
            ) for p in featured_prods[:4]
        ]

        return ChatResponse(
            reply=reply,
            products=prod_cards,
            actions=[ChatAction(type="NAVIGATE", label="Explore All Categories", url="/categories")]
        )

    # 2. RECIPES & COOKING ADVICE ("how to make sambar", "sambar recipe", "rasam eppadi seivathu")
    if re.search(r"\b(recipe|seivathu|eppadi seiyanum|how to make|how to cook|samayal|cooking|dish|dishes)\b", query_lower) or \
       re.search(r"\b(sambar|rasam|biryani|pongal|idli|dosa|kurma|payasam)\b", query_lower):
        
        dish = "sambar"
        if "rasam" in query_lower:
            dish = "rasam"
        elif "biryani" in query_lower:
            dish = "biryani"
        elif "pongal" in query_lower:
            dish = "pongal"
        elif "idli" in query_lower or "dosa" in query_lower:
            dish = "idli/dosa batter"

        if is_tanglish:
            reply = (
                f"🍲 **சுவையான {dish.title()} செய்முறை (Recipe Guide)**:\n\n"
                f"**தேவையான மளிகைப் பொருட்கள் (எங்கள் ஸ்டோரில் கிடைக்கும்)**:\n"
                f"• துவரம்பருப்பு (Toor Dal), சாம்பார் தூள் (Sambar Powder), மஞ்சள் தூள், கடுகு, சீரகம், பெருங்காயம், நல்லெண்ணெய்/நெய் மற்றும் நற்பதமான காய்கறிகள்.\n\n"
                f"**செய்முறை (Easy Steps)**:\n"
                f"1. துவரம்பருப்பை மஞ்சள் தூள் மற்றும் சிறிது எண்ணெய் சேர்த்து குக்கரில் 3-4 விசில் விட்டு வேக வைக்கவும்.\n"
                f"2. கடாயில் நல்லெண்ணெய் ஊற்றி கடுகு, சீரகம், கறிவேப்பிலை, பெருங்காயம் தாளிக்கவும்.\n"
                f"3. வெங்காயம், தக்காளி மற்றும் காய்கறிகளை வதக்கி, சாம்பார் தூள் மற்றும் உப்பு சேர்க்கவும்.\n"
                f"4. புளிக்கரைசல் மற்றும் வெந்த பருப்பைச் சேர்த்து 8-10 நிமிடங்கள் கொதிக்க விட்டு, கொத்தமல்லி தூவி இறக்கவும்!\n\n"
                f"🛒 இந்த சமையலுக்கு தேவையான மளிகைப் பொருட்கள் அனைத்தையும் எங்கள் ஸ்டோரில் சுலபமாக வாங்கலாம்!"
            )
        else:
            reply = (
                f"🍲 **Delicious {dish.title()} Recipe Guide**:\n\n"
                f"**Ingredients (Available at {store_name})**:\n"
                f"• Premium Toor Dal, Aachi/Sakthi Sambar Powder, Turmeric, Mustard Seeds, Cumin, Pure Gingelly Oil or Ghee, and Fresh Vegetables.\n\n"
                f"**Cooking Steps**:\n"
                f"1. Pressure-cook Toor Dal with a pinch of turmeric and oil until soft.\n"
                f"2. In a pan, temper mustard seeds, cumin, curry leaves, and asafoetida in gingelly oil.\n"
                f"3. Sauté onions, tomatoes, and vegetables; add sambar powder and salt to taste.\n"
                f"4. Pour in tamarind extract and cooked mashed dal. Simmer for 8-10 minutes and garnish with coriander leaves!\n\n"
                f"All these fresh staples are in stock and ready for express local delivery!"
            )

        # Attach toor dal or spices
        related_prods = db.query(models.Product).filter(
            models.Product.status == "active",
            or_(
                models.Product.name.ilike("%dal%"),
                models.Product.name.ilike("%oil%"),
                models.Product.name.ilike("%masala%")
            )
        ).limit(3).all()

        prod_items = [
            ChatProductItem(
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
            ) for p in related_prods
        ]

        return ChatResponse(reply=reply, products=prod_items)

    # 3. ADD TO CART QUERY ("add 2 kg rice to cart", "enakku 2 kg toor dal venum")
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
                    f"கார்ட்டை சரிபார்க்க 'Go to Cart' பட்டனை அழுத்தவும்."
                )
            else:
                reply = (
                    f"✅ Added **{actual_qty} {target_prod.unit}** of **{target_prod.name}** to your shopping cart!\n\n"
                    f"• **Price:** ₹{eff_price:.2f} / {target_prod.unit}\n"
                    f"• **Total Value:** ₹{total_val:.2f}\n\n"
                    f"You can view your updated cart anytime by clicking below."
                )

            prod_item = ChatProductItem(
                id=target_prod.id,
                name=target_prod.name,
                name_ta=target_prod.name_ta,
                brand=target_prod.brand,
                price=target_prod.price,
                discount_price=target_prod.discount_price,
                stock_quantity=target_prod.stock_quantity,
                unit=target_prod.unit,
                image_url=target_prod.image_url,
                category_name=target_prod.category.name if target_prod.category else None,
                is_out_of_stock=False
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

            return ChatResponse(reply=reply, products=[prod_item], actions=[action])

    # 4. CART STATUS INQUIRY ("what is in my cart", "cart la enna irukku", "cart total")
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
                "🛒 உங்கள் கார்ட் தற்போது காலியாக உள்ளது. உங்களுக்குத் தேவையான பொருட்களை எளிதாகச் சேர்க்கலாம்!"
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

    # 5. ORDER TRACKING & STATUS ("my order status", "track order", "ORD22")
    if re.search(r"\b(order|status|track|delivery status|ord\d+|tracking)\b", query_lower):
        if not current_user:
            msg = (
                "📦 உங்கள் ஆர்டர் நிலையை (Order Status) அறிய தயவுசெய்து லாகின் செய்யவும்."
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

        # Check if user asked for a specific order ID (e.g. ORD22 or 22)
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

    # 6. OFFERS & COUPONS ("today offers", "discounts", "coupon code")
    if re.search(r"\b(offer|offers|coupon|coupons|discount|discounts|deal|deals|promo|தள்ளுபடி|சலுகை)\b", query_lower):
        coupons = db.query(models.Coupon).filter(models.Coupon.is_active == True).all()
        c_lines = []
        for c in coupons:
            dtype = f"{c.percentage_discount}% off" if c.discount_type == "percentage" else f"₹{c.fixed_amount_discount} off"
            c_lines.append(f"• **{c.code}**: {dtype} (Min purchase: ₹{c.min_order_amount})")

        c_text = "\n".join(c_lines) if c_lines else "• **WELCOME10**: 10% instant discount on your first order!"

        # Discounted products
        disc_prods = db.query(models.Product).filter(
            models.Product.status == "active",
            models.Product.discount_price.isnot(None),
            models.Product.discount_price < models.Product.price
        ).limit(4).all()

        p_items = [
            ChatProductItem(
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
            ) for p in disc_prods
        ]

        if is_tanglish:
            reply = (
                f"🎉 **இன்றைய சிறப்பு தள்ளுபடி சலுகைகள் & கூப்பன்கள் (Today's Offers)**:\n\n"
                f"**கூப்பன் குறியீடுகள் (Coupon Codes)**:\n{c_text}\n\n"
                f"தள்ளுபடியில் கிடைக்கும் முக்கியப் பொருட்களை கீழே பார்க்கலாம்:"
            )
        else:
            reply = (
                f"🎉 **Today's Special Discounts & Coupons**:\n\n"
                f"**Active Coupon Codes**:\n{c_text}\n\n"
                f"Check out our handpicked discounted groceries below:"
            )

        return ChatResponse(
            reply=reply,
            products=p_items,
            actions=[ChatAction(type="NAVIGATE", label="Browse All Offers", url="/products")]
        )

    # 7. SPECIFIC PRODUCT PRICE & AVAILABILITY LOOKUP
    matched_prod = resolve_context_product(query_lower, history, db)
    if matched_prod:
        eff_price = matched_prod.discount_price if matched_prod.discount_price else matched_prod.price
        is_instock = matched_prod.stock_quantity > 0
        stock_text = f"இருப்பு உள்ளது ({matched_prod.stock_quantity} {matched_prod.unit})" if is_instock else "தற்போது கையிருப்பில் இல்லை (Out of stock)"
        stock_text_en = f"In Stock ({matched_prod.stock_quantity} {matched_prod.unit})" if is_instock else "Currently Out of Stock"

        if is_tanglish:
            reply = (
                f"🌾 **{matched_prod.name}** {matched_prod.name_ta or ''}\n\n"
                f"• **விலை:** **₹{eff_price:.2f} per {matched_prod.unit}**\n"
                f"• **பிராண்ட்:** {matched_prod.brand or 'Nellai Special'}\n"
                f"• **இருப்பு நிலை:** **{stock_text}**\n\n"
                f"நேரடியாக உங்கள் கார்ட்டில் சேர்க்க கீழே உள்ள பட்டனை அழுத்தலாம்:"
            )
        else:
            reply = (
                f"🌾 **{matched_prod.name}** {matched_prod.name_ta or ''}\n\n"
                f"• **Price:** **₹{eff_price:.2f} per {matched_prod.unit}**\n"
                f"• **Brand:** {matched_prod.brand or 'Nellai Special'}\n"
                f"• **Availability:** **{stock_text_en}**\n\n"
                f"You can add it directly to your cart or view details below:"
            )

        prod_card = ChatProductItem(
            id=matched_prod.id,
            name=matched_prod.name,
            name_ta=matched_prod.name_ta,
            brand=matched_prod.brand,
            price=matched_prod.price,
            discount_price=matched_prod.discount_price,
            stock_quantity=matched_prod.stock_quantity,
            unit=matched_prod.unit,
            image_url=matched_prod.image_url,
            category_name=matched_prod.category.name if matched_prod.category else None,
            is_out_of_stock=not is_instock
        )

        return ChatResponse(reply=reply, products=[prod_card])

    # 8. STORE LOCATION, TIMINGS, DELIVERY & CONTACT
    if re.search(r"\b(where|address|location|enga|irukku|dharapuram|avinashipalayam|tiruppur|முகவரி|இடம்)\b", query_lower):
        reply = (
            f"📍 **{store_name} இருப்பிடம் (Store Address)**:\n\n"
            f"• **முகவரி**: {store_address}\n"
            f"• **அடையாளம்**: தாராபுரம் மெயின் ரோடு, அவினாசிபாளையம் பஸ் நிறுத்தம் அருகில், திருப்பூர் மாவட்டம் - 641654.\n"
            f"• **தொடர்பு எண்**: {store_phone}\n\n"
            f"நேரில் வந்து வாங்கவும் அல்லது எங்கள் ஆப் மூலம் ஹோம் டெலிவரி பெறவும் அன்புடன் வரவேற்கிறோம்!"
            if is_tanglish else
            f"📍 **{store_name} Location & Address**:\n\n"
            f"• **Address**: {store_address}\n"
            f"• **Landmark**: Dharapuram Main Road, near Avinashipalayam Bus Stop, Tiruppur - 641654.\n"
            f"• **Helpline**: {store_phone}\n\n"
            f"Visit our supermarket or order online for fast doorstep delivery!"
        )
        return ChatResponse(reply=reply, actions=[ChatAction(type="CONTACT_STORE", label="Call Store", url=f"tel:{store_phone}")])

    if re.search(r"\b(timing|timings|time|hours|open|close|neram|thirakkum|moodum)\b", query_lower):
        reply = (
            f"⏰ **கடை செயல்படும் நேரம் (Store Timings)**:\n\n"
            f"• **நேரம்**: **{store_hours}**\n"
            f"• வாரத்தின் 7 நாட்களும் தொடர்ந்து கடை செயல்படும்.\n"
            f"• ஆன்லைன் இணையதளத்தில் 24x7 எப்போது வேண்டுமானாலும் ஆர்டர் செய்யலாம்!"
            if is_tanglish else
            f"⏰ **Store Business Hours**:\n\n"
            f"• **Hours**: **{store_hours}**\n"
            f"• Open all 7 days a week (Monday through Sunday).\n"
            f"• Online website orders can be placed 24/7!"
        )
        return ChatResponse(reply=reply)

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
        return ChatResponse(reply=reply)

    # 9. GREETINGS & CASUAL HELLO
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
        return ChatResponse(reply=reply)

    # 10. POLITE & CLARIFYING DYNAMIC FALLBACK
    featured = db.query(models.Product).filter(
        models.Product.status == "active",
        models.Product.stock_quantity > 0
    ).order_by(models.Product.stock_quantity.desc()).limit(3).all()

    feat_items = [
        ChatProductItem(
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
            is_out_of_stock=False
        ) for p in featured
    ]

    if is_tanglish:
        reply = (
            f"நான் உங்கள் கேள்விக்கு பதிலளிக்க தயாராக உள்ளேன்! "
            f"'{raw_query}' என்பது குறித்த கூடுதல் விவரங்களை அல்லது என்ன மளிகைப் பொருள் தேவை என்பதை குறிப்பிட முடியுமா?\n\n"
            f"மளிகைப் பொருட்கள், விலை, சமையல் செய்முறை, டெலிவரி, கார்ட் அல்லது உங்கள் ஆர்டர் பற்றி எந்தக் கேள்வியையும் என்னிடம் கேட்கலாம்."
        )
    else:
        reply = (
            f"I'm here to help with your grocery shopping! "
            f"Could you please share a few more details about '{raw_query}' or which item you are looking for?\n\n"
            f"You can ask about any grocery staples, live stock, prices, recipes, delivery, or track your orders."
        )

    return ChatResponse(reply=reply, products=feat_items)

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
    - Integrates Google Gemini LLM using backend GEMINI_API_KEY.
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
        # Check if the query is about specific products to also return rich cards
        matched_prod = resolve_context_product(raw_query.lower(), history, db)
        cards = []
        if matched_prod:
            cards.append(
                ChatProductItem(
                    id=matched_prod.id,
                    name=matched_prod.name,
                    name_ta=matched_prod.name_ta,
                    brand=matched_prod.brand,
                    price=matched_prod.price,
                    discount_price=matched_prod.discount_price,
                    stock_quantity=matched_prod.stock_quantity,
                    unit=matched_prod.unit,
                    image_url=matched_prod.image_url,
                    category_name=matched_prod.category.name if matched_prod.category else None,
                    is_out_of_stock=matched_prod.stock_quantity <= 0
                )
            )

        # Check if query was asking for orders to attach order card
        order_cards = []
        if current_user and re.search(r"\b(order|status|ord\d+|tracking)\b", raw_query.lower()):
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
            orders=order_cards
        )

    # 4. Fallback to Dynamic Contextual Knowledge Engine
    return generate_smart_response(raw_query, history, context, db, current_user)
