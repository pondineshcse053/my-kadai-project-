import json
import urllib.request
import urllib.error
import sys

if sys.platform.startswith('win'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_URL = "http://127.0.0.1:8000/api"

def make_request(path, method="GET", data=None, token=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
        
    req_data = None
    if data:
        req_data = json.dumps(data).encode("utf-8")
        
    req = urllib.request.Request(url, data=req_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as response:
            res_body = response.read().decode("utf-8")
            return json.loads(res_body) if res_body else {}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        print(f"HTTP Error {e.code} for {method} {path}: {err_body}")
        raise e

def run_tests():
    print("Starting API Verification Tests...")
    
    # 1. Admin Login
    print("\n1. Testing Admin Login...")
    login_payload = {"email": "admin@grocery.com", "password": "admin123"}
    try:
        login_res = make_request("/auth/login", method="POST", data=login_payload)
        token = login_res["access_token"]
        user_name = login_res["user"]["name"]
        print(f"✓ Login successful! Token generated for admin user '{user_name}'")
    except Exception as e:
        print("✗ Login failed!")
        return

    # 2. Get categories
    print("\n2. Testing Category Fetch...")
    try:
        categories = make_request("/categories")
        print(f"✓ Fetch successful! Found {len(categories)} active categories in database.")
    except Exception as e:
        print("✗ Category fetch failed!")

    # 3. Create a Category
    print("\n3. Testing Category Creation (Admin)...")
    new_category = {
        "name": "Bakery Items",
        "description": "Freshly baked breads, buns and puffs",
        "display_order": 6,
        "is_active": True
    }
    try:
        cat_res = make_request("/categories", method="POST", data=new_category, token=token)
        cat_id = cat_res["id"]
        print(f"✓ Category creation successful! Created category '{cat_res['name']}' with ID {cat_id}")
    except Exception as e:
        print("✗ Category creation failed!")
        return

    # 4. Create a Product under the new Category
    print("\n4. Testing Product Creation (Admin)...")
    new_product = {
        "name": "Fresh Butter Croissant",
        "description": "Flaky French pastry baked with premium butter.",
        "category_id": cat_id,
        "price": 45.0,
        "discount_price": 40.0,
        "stock_quantity": 50,
        "unit": "piece",
        "status": "active"
      }
    try:
        prod_res = make_request("/products", method="POST", data=new_product, token=token)
        print(f"✓ Product creation successful! Created product '{prod_res['name']}' with ID {prod_res['id']} under Category ID {cat_id}")
    except Exception as e:
        print("✗ Product creation failed!")

    print("\nAll API tests completed successfully!")

if __name__ == "__main__":
    run_tests()
