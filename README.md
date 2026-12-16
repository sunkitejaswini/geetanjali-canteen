# Geetanjali Canteen

A clean, minimal Node.js & Express web application for placing canteen orders and generating itemized GST bills.

## Features

- **Order Input (`GET /`)**: Enter student name and item quantities for Veg biryani (₹120), Masala dosa (₹60), and Tea (₹15).
- **Bill Generation (`POST /bill` & `GET /bill`)**: Calculates line-item totals, subtotal, 5% GST, and grand total, assigns sequential order IDs (`ORD-1001`, `ORD-1002`, ...), and persists orders to `data/orders.json`.
- **Clean UI**: Matches the minimal card-based layout with validation and a "New order" flow.

## Getting Started

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
