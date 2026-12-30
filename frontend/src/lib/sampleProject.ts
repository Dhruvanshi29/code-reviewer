import type { FileEntry } from '../store/reviewStore'

/** Small project with deliberate problems, for trying the dashboards. */
export const SAMPLE_PROJECT: FileEntry[] = [
  {
    name: 'shop/db.py',
    content: `import sqlite3

def connect():
    return sqlite3.connect("shop.db")

def find_user(email):
    # Built by joining strings: open to SQL injection
    query = "SELECT id, email FROM users WHERE email = '" + email + "'"
    return connect().execute(query).fetchone()
`,
  },
  {
    name: 'shop/pricing.py',
    content: `def average_price(items):
    return sum(i["price"] for i in items) / len(items)

def apply_discount(price, percent):
    return price - price * percent / 100

def old_tax(price):
    # Nothing calls this any more
    return price * 0.175
`,
  },
  {
    name: 'shop/orders.py',
    content: `from shop.db import find_user, connect
from shop.pricing import apply_discount

def place_order(email, price):
    user = find_user(email)
    total = apply_discount(price, 10)
    try:
        connect().execute("INSERT INTO orders VALUES (?, ?)", (user[0], total))
    except:
        pass
    return total
`,
  },
  {
    name: 'shop/api.py',
    content: `from fastapi import FastAPI
from shop.orders import place_order

app = FastAPI()

@app.post("/orders")
def create_order(email: str, price: float):
    return {"total": place_order(email, price)}
`,
  },
]
