from app.database import SessionLocal, engine, Base
from app import models, security
from app.main import run_migrations
from datetime import datetime, timedelta

def seed_db():
    # Run column migrations first
    run_migrations()
    # Make sure tables exist
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        # 1. Seed Users
        admin_email = "admin@grocery.com"
        admin = db.query(models.User).filter(models.User.email == admin_email).first()
        if not admin:
            admin = models.User(
                name="Store Admin",
                email=admin_email,
                hashed_password=security.get_password_hash("admin123"),
                role="admin",
                phone="9999999999",
                address="Admin Store Head Office"
            )
            db.add(admin)
            print("Admin user seeded.")
            
        customer_email = "customer@grocery.com"
        customer = db.query(models.User).filter(models.User.email == customer_email).first()
        if not customer:
            customer = models.User(
                name="John Doe",
                email=customer_email,
                hashed_password=security.get_password_hash("customer123"),
                role="customer",
                phone="9876543210",
                address="123 Gandhi Street, Adyar, Chennai - 600020"
            )
            db.add(customer)
            print("Customer user seeded.")

        db.commit()
        db.refresh(customer)

        # 2. Seed Categories (All 11 Core Categories)
        categories_data = [
            {
                "name": "Rice and Grains",
                "description": "Daily essentials aged basmati rice, ponni rice, millets, and wheat flour",
                "display_order": 1,
                "image_url": "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Pulses",
                "description": "High-protein unpolished toor dal, moong dal, urad dal, and chana",
                "display_order": 2,
                "image_url": "https://images.unsplash.com/photo-1547058881-aa0edd92aab3?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Oil and Ghee",
                "description": "Cold-pressed sesame oil, pure groundnut oil, sunflower oil, and aromatic cow ghee",
                "display_order": 3,
                "image_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Spices and Masala",
                "description": "Authentic turmeric, red chilli, sambar masala, cumin, and whole aromatic spices",
                "display_order": 4,
                "image_url": "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Fruits and Vegetables",
                "description": "Farm-fresh daily organic fruits, country vegetables, and leafy greens",
                "display_order": 5,
                "image_url": "https://images.unsplash.com/photo-1610348725531-843dff563e2c?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Snacks and Sweets",
                "description": "Traditional South Indian murukku, mixture, banana chips, and premium sweets",
                "display_order": 6,
                "image_url": "https://images.unsplash.com/photo-1599490659213-e2b9527bd087?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Beverages",
                "description": "South Indian filter coffee, aromatic tea, tender coconut, and fresh fruit juices",
                "display_order": 7,
                "image_url": "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Dairy Products",
                "description": "Pure farm milk, rich curd, malai paneer, butter, and cheese",
                "display_order": 8,
                "image_url": "https://images.unsplash.com/photo-1528750997573-59b89d56f4f7?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Personal Care",
                "description": "Ayurvedic soaps, herbal shampoos, toothpastes, and hair oils",
                "display_order": 9,
                "image_url": "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Cleaning Products",
                "description": "Eco-friendly dishwash liquids, laundry detergents, floor cleaners, and disinfectants",
                "display_order": 10,
                "image_url": "https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80"
            },
            {
                "name": "Baby Care",
                "description": "Gentle baby wipes, diapers, baby shampoos, moisturizing lotions, and baby cereals",
                "display_order": 11,
                "image_url": "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=600&q=80"
            },
            # Compatibility Aliases for existing records
            {
                "name": "Fruits & Vegetables",
                "description": "Fresh farm-sourced organic fruits and vegetables",
                "display_order": 12,
                "image_url": "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80"
            },
            {
                "name": "Grocery & Staples",
                "description": "Daily essentials rice, flour, grains, and dals",
                "display_order": 13,
                "image_url": "https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=400&q=80"
            },
            {
                "name": "Dairy & Eggs",
                "description": "Fresh milk, butter, cheese, and farm eggs",
                "display_order": 14,
                "image_url": "https://images.unsplash.com/photo-1528498033373-3c6c08e93d79?auto=format&fit=crop&w=400&q=80"
            },
            {
                "name": "Bakery Items",
                "description": "Freshly baked bread, croissants, cakes, and pastries",
                "display_order": 15,
                "image_url": "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=400&q=80"
            }
        ]

        db_categories = {}
        for cat in categories_data:
            existing = db.query(models.Category).filter(models.Category.name == cat["name"]).first()
            if not existing:
                existing = models.Category(
                    name=cat["name"],
                    description=cat["description"],
                    display_order=cat["display_order"],
                    image_url=cat["image_url"],
                    is_active=True
                )
                db.add(existing)
                db.commit()
                db.refresh(existing)
                print(f"Category '{cat['name']}' seeded.")
            else:
                existing.description = cat["description"]
                existing.display_order = cat["display_order"]
                existing.image_url = cat["image_url"]
                db.commit()
                db.refresh(existing)
                print(f"Category '{cat['name']}' updated.")
            db_categories[cat["name"]] = existing

        # 3. Seed Products with Tamil Names and Brands
        products_data = [
            # 1. Rice and Grains
            {
                "name": "Nellai Deluxe Ponni Boiled Rice",
                "name_ta": "நெல்லை டீலக்ஸ் பொன்னி புழுங்கல் அரிசி",
                "brand": "Nellai Special",
                "description": "Superior aged Ponni boiled rice, highly digestable and ideal for daily South Indian meals.",
                "category_name": "Rice and Grains",
                "price": 68.0,
                "discount_price": 62.0,
                "stock_quantity": 300,
                "unit": "kg",
                "status": "active",
                "barcode": "890100100101",
                "image_url": "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 25,
                "expiry_date": (datetime.now() + timedelta(days=365)).date().isoformat()
            },
            {
                "name": "Daawat Rozana Basmati Rice",
                "name_ta": "தாவத் ரோஸானா பாசுமதி அரிசி",
                "brand": "Daawat",
                "description": "Rich long grain aromatic basmati rice for fragrant biryanis and pulao.",
                "category_name": "Rice and Grains",
                "price": 140.0,
                "discount_price": 125.0,
                "stock_quantity": 180,
                "unit": "kg",
                "status": "active",
                "barcode": "890100100102",
                "image_url": "https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=300)).date().isoformat()
            },
            {
                "name": "Aashirvaad Shudh Chakki Atta",
                "name_ta": "ஆசீர்வாத் சுத்த சக்கி கோதுமை மாவு",
                "brand": "Aashirvaad",
                "description": "100% whole wheat grains stone ground for delightfully soft and healthy rotis.",
                "category_name": "Rice and Grains",
                "price": 75.0,
                "discount_price": 68.0,
                "stock_quantity": 120,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100103",
                "image_url": "https://images.unsplash.com/photo-1574085733277-851d9d856a3a?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 20,
                "expiry_date": (datetime.now() + timedelta(days=120)).date().isoformat()
            },

            # 2. Pulses
            {
                "name": "Tata Sampann Unpolished Toor Dal",
                "name_ta": "டாடா சம்பன் துவரம் பருப்பு",
                "brand": "Tata Sampann",
                "description": "Unpolished yellow pigeon peas rich in natural protein and delicious aroma.",
                "category_name": "Pulses",
                "price": 175.0,
                "discount_price": 158.0,
                "stock_quantity": 90,
                "unit": "kg",
                "status": "active",
                "barcode": "890100100201",
                "image_url": "https://images.unsplash.com/photo-1547058881-aa0edd92aab3?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=180)).date().isoformat()
            },
            {
                "name": "Organic Whole Urad Dal (Black Gram)",
                "name_ta": "ஆர்கானிக் முழு உளுத்தம் பருப்பு",
                "brand": "24 Mantra Organic",
                "description": "High-fiber black gram, essential for authentic soft idlis and crispy medu vadas.",
                "category_name": "Pulses",
                "price": 160.0,
                "discount_price": 145.0,
                "stock_quantity": 80,
                "unit": "kg",
                "status": "active",
                "barcode": "890100100202",
                "image_url": "https://images.unsplash.com/photo-1585994192701-f1a505c8574a?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 10,
                "expiry_date": (datetime.now() + timedelta(days=150)).date().isoformat()
            },

            # 3. Oil and Ghee
            {
                "name": "Idhayam Gingelly Sesame Oil",
                "name_ta": "இதயம் நல்லெண்ணெய்",
                "brand": "Idhayam",
                "description": "Cold-pressed pure gingelly sesame oil providing quintessential Tamil Nadu culinary flavor.",
                "category_name": "Oil and Ghee",
                "price": 280.0,
                "discount_price": 265.0,
                "stock_quantity": 110,
                "unit": "litre",
                "status": "active",
                "barcode": "890100100301",
                "image_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=240)).date().isoformat()
            },
            {
                "name": "Aavin Pure Cow Ghee",
                "name_ta": "ஆவின் தூய பசும் நெய்",
                "brand": "Aavin",
                "description": "Rich golden granular cow ghee with classic traditional aroma and divine taste.",
                "category_name": "Oil and Ghee",
                "price": 620.0,
                "discount_price": 590.0,
                "stock_quantity": 40,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100302",
                "image_url": "https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 8,
                "expiry_date": (datetime.now() + timedelta(days=180)).date().isoformat()
            },

            # 4. Spices and Masala
            {
                "name": "Sakthi Sambar Masala Powder",
                "name_ta": "சக்தி சாம்பார் பொடி",
                "brand": "Sakthi",
                "description": "Traditional blend of roasted spices for aromatic, restaurant-style South Indian sambar.",
                "category_name": "Spices and Masala",
                "price": 65.0,
                "discount_price": 58.0,
                "stock_quantity": 150,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100401",
                "image_url": "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 20,
                "expiry_date": (datetime.now() + timedelta(days=240)).date().isoformat()
            },
            {
                "name": "Aachi Turmeric Powder (Manjal)",
                "name_ta": "ஆச்சி மஞ்சள் தூள்",
                "brand": "Aachi",
                "description": "100% natural turmeric powder enriched with high curcumin content.",
                "category_name": "Spices and Masala",
                "price": 45.0,
                "discount_price": 40.0,
                "stock_quantity": 130,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100402",
                "image_url": "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=365)).date().isoformat()
            },

            # 5. Fruits and Vegetables
            {
                "name": "Fresh Organic Bananas (Poovan / Robusta)",
                "name_ta": "நாட்டு பூவன் வாழைப்பழம்",
                "brand": "Nellai Farm",
                "description": "Sweet, naturally ripened potassium-rich country bananas directly from local farms.",
                "category_name": "Fruits and Vegetables",
                "price": 60.0,
                "discount_price": 50.0,
                "stock_quantity": 140,
                "unit": "kg",
                "status": "active",
                "barcode": "890100100501",
                "image_url": "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=6)).date().isoformat()
            },
            {
                "name": "Country Red Tomatoes (Nattu Thakkali)",
                "name_ta": "நாட்டு தக்காளி பழம்",
                "brand": "Nellai Farm",
                "description": "Juicy, tangy farm-fresh country tomatoes for flavorful gravies and rasam.",
                "category_name": "Fruits and Vegetables",
                "price": 45.0,
                "discount_price": 38.0,
                "stock_quantity": 110,
                "unit": "kg",
                "status": "active",
                "barcode": "890100100502",
                "image_url": "https://images.unsplash.com/photo-1595855759920-86582396756a?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 10,
                "expiry_date": (datetime.now() + timedelta(days=5)).date().isoformat()
            },

            # 6. Snacks and Sweets
            {
                "name": "Grand Sweets Traditional Murukku",
                "name_ta": "நெல்லை கை முறுக்கு",
                "brand": "Grand Sweets",
                "description": "Crispy handmade rice flour snack delicately seasoned with cumin and sesame seeds.",
                "category_name": "Snacks and Sweets",
                "price": 85.0,
                "discount_price": 75.0,
                "stock_quantity": 75,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100601",
                "image_url": "https://images.unsplash.com/photo-1599490659213-e2b9527bd087?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 12,
                "expiry_date": (datetime.now() + timedelta(days=60)).date().isoformat()
            },
            {
                "name": "Nellai Special Halwa Box",
                "name_ta": "நெல்லை கோதுமை அல்வா",
                "brand": "Nellai Sri Sakthi",
                "description": "Authentic Thamirabarani water fermented wheat halwa soaked in rich ghee and cashews.",
                "category_name": "Snacks and Sweets",
                "price": 220.0,
                "discount_price": 199.0,
                "stock_quantity": 50,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100602",
                "image_url": "https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 10,
                "expiry_date": (datetime.now() + timedelta(days=20)).date().isoformat()
            },

            # 7. Beverages
            {
                "name": "Narasu's Udhayam Filter Coffee Powder",
                "name_ta": "நரசுஸ் உதயம் ஃபில்டர் காபி தூள்",
                "brand": "Narasu's",
                "description": "80:20 rich blend of plantation peaberry coffee and chicory for strong South Indian filter kaapi.",
                "category_name": "Beverages",
                "price": 160.0,
                "discount_price": 145.0,
                "stock_quantity": 90,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100701",
                "image_url": "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=180)).date().isoformat()
            },
            {
                "name": "Taj Mahal Premium Tea",
                "name_ta": "தாஜ்மஹால் பிரீமியம் தேயிலை",
                "brand": "Brooke Bond",
                "description": "Exquisite Assam tea leaves delivering unmatched rich color and uplifting aroma.",
                "category_name": "Beverages",
                "price": 170.0,
                "discount_price": 155.0,
                "stock_quantity": 85,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100702",
                "image_url": "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 10,
                "expiry_date": (datetime.now() + timedelta(days=240)).date().isoformat()
            },

            # 8. Dairy Products
            {
                "name": "Aavin Green Magic Homogenized Milk",
                "name_ta": "ஆவின் கிரீன் மேஜிக் பால்",
                "brand": "Aavin",
                "description": "Pasteurized standardized milk 4.5% fat, safe and wholesome for the entire family.",
                "category_name": "Dairy Products",
                "price": 32.0,
                "discount_price": 30.0,
                "stock_quantity": 200,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100801",
                "image_url": "https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 25,
                "expiry_date": (datetime.now() + timedelta(days=2)).date().isoformat()
            },
            {
                "name": "Milky Mist Fresh Malai Paneer",
                "name_ta": "மில்கி மிஸ்ட் மலாய் பன்னீர்",
                "brand": "Milky Mist",
                "description": "Soft and succulent cottage cheese made from pure milk for curries and tikka.",
                "category_name": "Dairy Products",
                "price": 125.0,
                "discount_price": 115.0,
                "stock_quantity": 45,
                "unit": "packet",
                "status": "active",
                "barcode": "890100100802",
                "image_url": "https://images.unsplash.com/photo-1528750997573-59b89d56f4f7?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 10,
                "expiry_date": (datetime.now() + timedelta(days=12)).date().isoformat()
            },

            # 9. Personal Care
            {
                "name": "Medimix Ayurvedic 18 Herbs Soap",
                "name_ta": "மெடிமிக்ஸ் 18 மூலிகை சோப்",
                "brand": "Medimix",
                "description": "Classic herbal Ayurvedic bath soap that nourishes skin and prevents blemishes.",
                "category_name": "Personal Care",
                "price": 42.0,
                "discount_price": 38.0,
                "stock_quantity": 160,
                "unit": "piece",
                "status": "active",
                "barcode": "890100100901",
                "image_url": "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 20,
                "expiry_date": (datetime.now() + timedelta(days=500)).date().isoformat()
            },
            {
                "name": "Dabur Red Ayurvedic Toothpaste",
                "name_ta": "டாபர் ரெட் ஆயுர்வேத பற்பசை",
                "brand": "Dabur",
                "description": "Clinically proven herbal toothpaste containing clove and mint for healthy teeth and gums.",
                "category_name": "Personal Care",
                "price": 60.0,
                "discount_price": 54.0,
                "stock_quantity": 95,
                "unit": "piece",
                "status": "active",
                "barcode": "890100100902",
                "image_url": "https://images.unsplash.com/photo-1559599101-f09722fb4948?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=365)).date().isoformat()
            },

            # 10. Cleaning Products
            {
                "name": "Surf Excel Quick Wash Detergent",
                "name_ta": "சர்ப் எக்செல் துணி துவைக்கும் பவுடர்",
                "brand": "Surf Excel",
                "description": "Superior stain removal detergent powder with uplifting fresh scent.",
                "category_name": "Cleaning Products",
                "price": 145.0,
                "discount_price": 130.0,
                "stock_quantity": 80,
                "unit": "packet",
                "status": "active",
                "barcode": "890100101001",
                "image_url": "https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=730)).date().isoformat()
            },
            {
                "name": "Vim Lemon Dishwash Gel",
                "name_ta": "விம் எலுமிச்சை பாத்திரம் கழுவும் ஜெல்",
                "brand": "Vim",
                "description": "Power of 100 lemons tackling tough grease effortlessly with pleasant fragrance.",
                "category_name": "Cleaning Products",
                "price": 55.0,
                "discount_price": 49.0,
                "stock_quantity": 110,
                "unit": "piece",
                "status": "active",
                "barcode": "890100101002",
                "image_url": "https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 15,
                "expiry_date": (datetime.now() + timedelta(days=730)).date().isoformat()
            },

            # 11. Baby Care
            {
                "name": "Himalaya Gentle Baby Wipes (Pack of 72)",
                "name_ta": "இமாலயா குழந்தைகள் வைப்ஸ்",
                "brand": "Himalaya",
                "description": "Infused with Aloe Vera and Indian Lotus to gently cleanse delicate infant skin.",
                "category_name": "Baby Care",
                "price": 180.0,
                "discount_price": 155.0,
                "stock_quantity": 60,
                "unit": "packet",
                "status": "active",
                "barcode": "890100101101",
                "image_url": "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 10,
                "expiry_date": (datetime.now() + timedelta(days=365)).date().isoformat()
            },
            {
                "name": "Pampers All-Round Pants Diapers",
                "name_ta": "பாம்பர்ஸ் குழந்தைகள் டயப்பர்",
                "brand": "Pampers",
                "description": "Ultra-absorbent diaper pants with anti-rash lotion and up to 12 hours dryness.",
                "category_name": "Baby Care",
                "price": 399.0,
                "discount_price": 349.0,
                "stock_quantity": 40,
                "unit": "packet",
                "status": "active",
                "barcode": "890100101102",
                "image_url": "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80",
                "minimum_stock": 8,
                "expiry_date": (datetime.now() + timedelta(days=500)).date().isoformat()
            }
        ]

        seeded_products = {}
        for prod in products_data:
            existing = db.query(models.Product).filter(models.Product.name == prod["name"]).first()
            cat_obj = db_categories.get(prod["category_name"])
            if not cat_obj:
                continue
            cat_id = cat_obj.id
            if not existing:
                existing = models.Product(
                    name=prod["name"],
                    name_ta=prod.get("name_ta"),
                    brand=prod.get("brand"),
                    description=prod["description"],
                    category_id=cat_id,
                    price=prod["price"],
                    discount_price=prod["discount_price"],
                    stock_quantity=prod["stock_quantity"],
                    unit=prod["unit"],
                    status=prod["status"],
                    image_url=prod["image_url"],
                    barcode=prod.get("barcode"),
                    minimum_stock=prod.get("minimum_stock", 10),
                    expiry_date=prod.get("expiry_date")
                )
                db.add(existing)
                db.commit()
                db.refresh(existing)
                print(f"Product '{prod['name']}' seeded.")
            else:
                existing.name_ta = prod.get("name_ta")
                existing.brand = prod.get("brand")
                existing.description = prod["description"]
                existing.category_id = cat_id
                existing.price = prod["price"]
                existing.discount_price = prod["discount_price"]
                existing.stock_quantity = prod["stock_quantity"]
                existing.unit = prod["unit"]
                existing.status = prod["status"]
                existing.minimum_stock = prod.get("minimum_stock", 10)
                existing.expiry_date = prod.get("expiry_date")
                existing.image_url = prod["image_url"]
                if prod.get("barcode"):
                    existing.barcode = prod.get("barcode")
                db.commit()
                db.refresh(existing)
                print(f"Product '{prod['name']}' updated.")
            seeded_products[prod["name"]] = existing
        
        # 4. Seed Offers
        now = datetime.utcnow()
        offers_data = [
            {
                "title": "NELLAI SRI SAKTHI STORE",
                "description": "Flat 10% off on your first order above ₹500",
                "discount_percentage": 10.0,
                "coupon_code": "WELCOME10",
                "min_purchase_amount": 500.0,
                "image_url": "/uploads/welcome_banner.jpg",
                "is_active": True,
                "start_date": now - timedelta(days=5),
                "end_date": now + timedelta(days=365)
            },
            {
                "title": "Mega Grocery Offer",
                "description": "Save flat 20% on grocery staples when purchasing over ₹1000",
                "discount_percentage": 20.0,
                "coupon_code": "GROCERY20",
                "min_purchase_amount": 1000.0,
                "is_active": True,
                "start_date": now - timedelta(days=2),
                "end_date": now + timedelta(days=30)
            },
            {
                "title": "Fresh Farm Harvest Sale",
                "description": "Up to 25% discount on all fruits and vegetables today!",
                "discount_percentage": 15.0,
                "coupon_code": "FARM15",
                "min_purchase_amount": 250.0,
                "is_active": True,
                "start_date": now - timedelta(days=1),
                "end_date": now + timedelta(days=15)
            }
        ]

        for off in offers_data:
            existing = db.query(models.Offer).filter(models.Offer.coupon_code == off["coupon_code"]).first()
            if not existing:
                existing = models.Offer(
                    title=off["title"],
                    description=off["description"],
                    discount_percentage=off["discount_percentage"],
                    coupon_code=off["coupon_code"],
                    min_purchase_amount=off["min_purchase_amount"],
                    image_url=off.get("image_url"),
                    is_active=off["is_active"],
                    start_date=off["start_date"],
                    end_date=off["end_date"]
                )
                db.add(existing)
                print(f"Offer '{off['title']}' seeded.")
            else:
                existing.title = off["title"]
                existing.description = off["description"]
                existing.discount_percentage = off["discount_percentage"]
                existing.min_purchase_amount = off["min_purchase_amount"]
                existing.image_url = off.get("image_url")
                existing.is_active = off["is_active"]
                existing.start_date = off["start_date"]
                existing.end_date = off["end_date"]
                db.commit()
                print(f"Offer '{off['title']}' updated.")

        db.commit()

        # 5. Seed Coupons
        coupons_data = [
            {
                "code": "SUPER50",
                "discount_type": "percentage",
                "percentage_discount": 10.0,
                "fixed_amount_discount": 0.0,
                "min_order_amount": 300.0,
                "max_discount": 50.0,
                "start_date": now - timedelta(days=5),
                "expiry_date": now + timedelta(days=30),
                "usage_limit": 100,
                "is_active": True
            },
            {
                "code": "FLAT100",
                "discount_type": "fixed",
                "percentage_discount": 0.0,
                "fixed_amount_discount": 100.0,
                "min_order_amount": 800.0,
                "max_discount": 100.0,
                "start_date": now - timedelta(days=1),
                "expiry_date": now + timedelta(days=60),
                "usage_limit": 50,
                "is_active": True
            },
            {
                "code": "FREEPACK",
                "discount_type": "percentage",
                "percentage_discount": 100.0,
                "fixed_amount_discount": 0.0,
                "min_order_amount": 2000.0,
                "max_discount": 200.0,
                "start_date": now - timedelta(days=2),
                "expiry_date": now + timedelta(days=15),
                "usage_limit": 10,
                "is_active": True
            }
        ]

        for cp in coupons_data:
            existing = db.query(models.Coupon).filter(models.Coupon.code == cp["code"]).first()
            if not existing:
                existing = models.Coupon(
                    code=cp["code"],
                    discount_type=cp["discount_type"],
                    percentage_discount=cp["percentage_discount"],
                    fixed_amount_discount=cp["fixed_amount_discount"],
                    min_order_amount=cp["min_order_amount"],
                    max_discount=cp["max_discount"],
                    start_date=cp["start_date"],
                    expiry_date=cp["expiry_date"],
                    usage_limit=cp["usage_limit"],
                    used_count=0,
                    is_active=cp["is_active"]
                )
                db.add(existing)
                print(f"Coupon '{cp['code']}' seeded.")
        
        db.commit()

        # 6. Seed Delivery Areas
        areas_data = [
            {
                "pincode": "600020",
                "area_name": "Adyar, Chennai",
                "delivery_charge": 30.0,
                "estimated_delivery_time": "1-2 Hours",
                "is_available": True
            },
            {
                "pincode": "600028",
                "area_name": "Mylapore, Chennai",
                "delivery_charge": 0.0, # Free delivery area
                "estimated_delivery_time": "1-2 Hours",
                "is_available": True
            },
            {
                "pincode": "600040",
                "area_name": "Anna Nagar, Chennai",
                "delivery_charge": 50.0,
                "estimated_delivery_time": "2-4 Hours",
                "is_available": True
            },
            {
                "pincode": "600021",
                "area_name": "Royapuram, Chennai",
                "delivery_charge": 60.0,
                "estimated_delivery_time": "Next Day",
                "is_available": True
            }
        ]

        for ar in areas_data:
            existing = db.query(models.DeliveryArea).filter(models.DeliveryArea.pincode == ar["pincode"]).first()
            if not existing:
                existing = models.DeliveryArea(
                    pincode=ar["pincode"],
                    area_name=ar["area_name"],
                    delivery_charge=ar["delivery_charge"],
                    estimated_delivery_time=ar["estimated_delivery_time"],
                    is_available=ar["is_available"]
                )
                db.add(existing)
                print(f"Delivery Area '{ar['pincode']}' seeded.")
                
        db.commit()

        # 7. Seed Delivery Addresses
        if customer:
            existing_addr = db.query(models.DeliveryAddress).filter(models.DeliveryAddress.user_id == customer.id).first()
            if not existing_addr:
                addr1 = models.DeliveryAddress(
                    user_id=customer.id,
                    name="John Doe (Home)",
                    phone="9876543210",
                    address_line1="45 Gandhi Road",
                    address_line2="Adyar",
                    city="Chennai",
                    state="Tamil Nadu",
                    pincode="600020",
                    is_default=True
                )
                addr2 = models.DeliveryAddress(
                    user_id=customer.id,
                    name="John Doe (Office)",
                    phone="9876543210",
                    address_line1="88 Anna Salai",
                    address_line2="Mylapore",
                    city="Chennai",
                    state="Tamil Nadu",
                    pincode="600028",
                    is_default=False
                )
                db.add(addr1)
                db.add(addr2)
                print("Customer addresses seeded.")
                
        db.commit()

        # 8. Seed some initial order history to enable reviews immediately
        order_seeded = db.query(models.Order).filter(models.Order.user_id == customer.id).first()
        if not order_seeded and customer:
            # Seed a delivered order for bananas so john doe can review bananas
            bananas = seeded_products["Fresh Organic Bananas"]
            db_order = models.Order(
                user_id=customer.id,
                total_amount=60.0,
                discount_amount=0.0,
                final_amount=90.0, # including delivery charge
                status="Delivered",
                payment_status="Paid",
                shipping_address="45 Gandhi Road, Adyar, Chennai - 600020",
                phone="9876543210",
                delivery_charge=30.0,
                pincode="600020",
                estimated_delivery_time="1-2 Hours"
            )
            db.add(db_order)
            db.commit()
            db.refresh(db_order)
            
            db_item = models.OrderItem(
                order_id=db_order.id,
                product_id=bananas.id,
                quantity=1,
                price=50.0,
                unit="kg"
            )
            db.add(db_item)
            
            invoice_num = f"INV-{datetime.utcnow().strftime('%Y%m%d')}-{db_order.id:04d}"
            db_inv = models.Invoice(
                invoice_number=invoice_num,
                order_id=db_order.id
            )
            db.add(db_inv)
            db.commit()
            print("Delivered order seeded to enable product reviews.")

            # Seed a review for bananas
            review = models.Review(
                product_id=bananas.id,
                user_id=customer.id,
                rating=5,
                comment="Absolutely delicious and fresh organic bananas! Highly recommended."
            )
            db.add(review)
            db.commit()
            print("Product review seeded.")

        print("Database seeded successfully!")

    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_db()
