const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const MENU_ITEMS = [
  { id: 'veg_biryani', name: 'Veg biryani', price: 120 },
  { id: 'masala_dosa', name: 'Masala dosa', price: 60 },
  { id: 'tea', name: 'Tea', price: 15 },
];

const GST_RATE = 0.05;
const DATA_DIR = path.join(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/**
 * Escape HTML special characters to safely interpolate user input into templates.
 */
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadOrders() {
  if (!fs.existsSync(ORDERS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(ORDERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOrders(orders) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf8');
}

function getNextOrderId(orders) {
  const baseNumber = 1001;
  return `ORD-${baseNumber + orders.length}`;
}

function renderOrderForm({ studentName = '', quantities = {}, error = '' } = {}) {
  const itemRows = MENU_ITEMS.map((item) => {
    const qty = Number.isInteger(quantities[item.id]) ? quantities[item.id] : 0;
    return `
      <div class="item-row">
        <label class="item-label" for="qty-${item.id}">${escapeHtml(item.name)} ₹${item.price}</label>
        <input
          class="qty-input"
          id="qty-${item.id}"
          name="qty_${item.id}"
          type="number"
          min="0"
          step="1"
          value="${qty}"
        />
      </div>
    `;
  }).join('');

  const errorBlock = error
    ? `<div class="error-msg" role="alert">${escapeHtml(error)}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Geetanjali canteen</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <main class="card">
    <h1>Geetanjali canteen</h1>
    <form action="/bill" method="POST" novalidate>
      <div class="field">
        <label for="studentName">Student name</label>
        <input
          class="text-input"
          id="studentName"
          name="studentName"
          type="text"
          placeholder="Ravi Kumar"
          value="${escapeHtml(studentName)}"
          required
        />
      </div>

      <div class="items-header">
        <span>Item</span>
        <span class="qty-header">Qty</span>
      </div>

      ${itemRows}

      ${errorBlock}

      <button class="btn" type="submit">Generate bill</button>
    </form>
  </main>
</body>
</html>`;
}

function renderBillPage(order) {
  const linesHtml = order.items
    .map(
      (item) => `
      <div class="bill-row">
        <span>${escapeHtml(item.name)} &times; ${item.qty}</span>
        <span>₹${item.lineTotal.toFixed(2)}</span>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Bill ${escapeHtml(order.id)} - Geetanjali canteen</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <main class="card">
    <h1 class="bill-title">Bill ${escapeHtml(order.id)}</h1>
    <p class="subtitle">${escapeHtml(order.studentName)}</p>

    <div class="bill-lines">
      ${linesHtml}
    </div>

    <hr class="divider" />

    <div class="bill-lines">
      <div class="bill-row muted">
        <span>Subtotal</span>
        <span>₹${order.subtotal.toFixed(2)}</span>
      </div>
      <div class="bill-row muted">
        <span>GST 5%</span>
        <span>₹${order.gst.toFixed(2)}</span>
      </div>
    </div>

    <hr class="divider" />

    <div class="bill-row total">
      <span>Total</span>
      <span>₹${order.total.toFixed(2)}</span>
    </div>

    <div class="order-status">✓ Order saved</div>
    <a class="new-order-link" href="/">New order</a>
  </main>
</body>
</html>`;
}

app.get('/', (req, res) => {
  res.send(renderOrderForm());
});

app.post('/bill', (req, res) => {
  const studentName = String(req.body.studentName || '').trim();
  const quantities = {};
  const orderedItems = [];

  for (const item of MENU_ITEMS) {
    const rawQty = req.body[`qty_${item.id}`];
    const parsedQty = Number.parseInt(rawQty, 10);
    const qty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 0;
    quantities[item.id] = qty;
    if (qty > 0) {
      orderedItems.push({
        id: item.id,
        name: item.name,
        price: item.price,
        qty,
        lineTotal: item.price * qty,
      });
    }
  }

  if (!studentName) {
    return res
      .status(400)
      .send(renderOrderForm({ studentName, quantities, error: 'Please enter the student name.' }));
  }

  if (orderedItems.length === 0) {
    return res
      .status(400)
      .send(renderOrderForm({ studentName, quantities, error: 'Please select at least one item.' }));
  }

  const subtotal = orderedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const gst = Math.round(subtotal * GST_RATE * 100) / 100;
  const total = Math.round((subtotal + gst) * 100) / 100;

  const orders = loadOrders();
  const order = {
    id: getNextOrderId(orders),
    studentName,
    items: orderedItems,
    subtotal,
    gst,
    total,
    createdAt: new Date().toISOString(),
  };

  orders.push(order);
  saveOrders(orders);

  return res.status(201).send(renderBillPage(order));
});

app.get('/bill', (req, res) => {
  const orders = loadOrders();
  if (orders.length === 0) {
    return res.redirect('/');
  }
  const requestedId = req.query.id;
  const order = requestedId
    ? orders.find((entry) => entry.id === requestedId)
    : orders[orders.length - 1];

  if (!order) {
    return res.redirect('/');
  }
  return res.send(renderBillPage(order));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Geetanjali canteen running at http://localhost:${PORT}`);
  });
}

module.exports = app;
