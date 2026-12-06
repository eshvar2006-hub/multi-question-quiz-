"use strict";

// ---------- Data: the page is built from these objects ----------
// Prices are plain numbers in whole rupees. They are formatted only when shown.
const PRODUCTS = [
  { id: "notebook", name: "Spiral Notebook", category: "Stationery", price: 149, icon: "\uD83D\uDCD3", description: "200 ruled pages with a sturdy cover." },
  { id: "pens", name: "Gel Pen Pack", category: "Stationery", price: 99, icon: "\uD83D\uDD8A\uFE0F", description: "Set of 5 smooth blue gel pens." },
  { id: "sticky", name: "Sticky Notes", category: "Stationery", price: 79, icon: "\uD83D\uDCCC", description: "Four colours, 100 sheets each." },
  { id: "stand", name: "Laptop Stand", category: "Desk gear", price: 1299, icon: "\uD83D\uDCBB", description: "Foldable aluminium stand with 6 heights." },
  { id: "lamp", name: "LED Desk Lamp", category: "Desk gear", price: 899, icon: "\uD83D\uDCA1", description: "Three brightness levels, USB powered." },
  { id: "bottle", name: "Steel Water Bottle", category: "Desk gear", price: 399, icon: "\uD83E\uDDF4", description: "750 ml bottle that keeps drinks cold." },
  { id: "hub", name: "USB-C Hub", category: "Tech", price: 1199, icon: "\uD83D\uDD0C", description: "HDMI, two USB-A ports and a card reader." },
  { id: "keyboard", name: "Compact Keyboard", category: "Tech", price: 2499, icon: "\u2328\uFE0F", description: "Quiet wireless keyboard, 60-hour battery." },
];

const SETTINGS = {
  maxQty: 10,
  deliveryFee: 49,
  freeDeliveryOver: 999,
  storageKey: "tidy-desk-shop.cart.v1",
};

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

// ---------- State: cart is { productId: quantity } ----------
let cart = loadCart();
let activeCategory = "All";

function findProduct(id) {
  return PRODUCTS.find((p) => p.id === id); // look up by id, never by array position
}

function loadCart() {
  try {
    const raw = localStorage.getItem(SETTINGS.storageKey);
    if (!raw) return {};
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const clean = {};
    for (const [id, qty] of Object.entries(data)) {
      if (findProduct(id) && Number.isInteger(qty) && qty > 0) clean[id] = Math.min(qty, SETTINGS.maxQty);
    }
    return clean;
  } catch (err) {
    return {};
  }
}

function saveCart() {
  try { localStorage.setItem(SETTINGS.storageKey, JSON.stringify(cart)); } catch (err) { /* storage may be blocked */ }
}

// ---------- Cart actions ----------
function addToCart(id) {
  const product = findProduct(id);
  if (!product) return;
  const current = cart[id] || 0;
  if (current >= SETTINGS.maxQty) {
    announce("You can buy at most " + SETTINGS.maxQty + " of " + product.name + ".");
    return;
  }
  cart[id] = current + 1;
  announce(product.name + " added to cart.");
  updateCart();
}

function changeQty(id, delta) {
  if (!cart[id]) return;
  const next = cart[id] + delta;
  if (next <= 0) delete cart[id];
  else cart[id] = Math.min(next, SETTINGS.maxQty);
  updateCart();
}

function removeFromCart(id) {
  delete cart[id];
  updateCart();
}

function clearCart() {
  cart = {};
  updateCart();
}

function updateCart() {
  saveCart();
  renderCart();
}

// ---------- Totals ----------
function getCartLines() {
  return Object.entries(cart)
    .map(([id, qty]) => ({ product: findProduct(id), qty }))
    .filter((line) => line.product)
    .map((line) => ({ ...line, lineTotal: line.product.price * line.qty }));
}

function calculateTotals() {
  const lines = getCartLines();
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const delivery = subtotal === 0 || subtotal >= SETTINGS.freeDeliveryOver ? 0 : SETTINGS.deliveryFee;
  return { lines, count, subtotal, delivery, total: subtotal + delivery };
}

// ---------- Elements ----------
const grid = document.getElementById("product-grid");
const filters = document.getElementById("filters");
const cartItems = document.getElementById("cart-items");
const cartEmpty = document.getElementById("cart-empty");
const badge = document.getElementById("cart-badge");
const checkoutBtn = document.getElementById("checkout-btn");
const clearBtn = document.getElementById("clear-btn");
const hint = document.getElementById("delivery-hint");
const announceEl = document.getElementById("announce");
const dialog = document.getElementById("checkout-dialog");
const checkoutView = document.getElementById("checkout-view");
const doneView = document.getElementById("done-view");

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function announce(message) {
  announceEl.textContent = "";
  setTimeout(() => { announceEl.textContent = message; }, 50);
}

// ---------- Rendering: products ----------
function renderFilters() {
  const categories = ["All", ...new Set(PRODUCTS.map((p) => p.category))];
  filters.replaceChildren();
  categories.forEach((name) => {
    const btn = el("button", "", name);
    btn.type = "button";
    btn.dataset.category = name;
    btn.setAttribute("aria-pressed", String(name === activeCategory));
    filters.append(btn);
  });
}

function renderProducts() {
  grid.replaceChildren();
  PRODUCTS.filter((p) => activeCategory === "All" || p.category === activeCategory).forEach((p) => {
    const li = el("li", "product");
    const icon = el("div", "product-icon", p.icon);
    icon.setAttribute("aria-hidden", "true");
    const add = el("button", "btn primary add-btn", "Add");
    add.type = "button";
    add.dataset.id = p.id;
    add.setAttribute("aria-label", "Add " + p.name + " to cart");
    const foot = el("div", "product-foot");
    foot.append(el("span", "price", money.format(p.price)), add);
    li.append(icon, el("h3", "", p.name), el("p", "product-cat", p.category), el("p", "product-desc", p.description), foot);
    grid.append(li);
  });
}

// ---------- Rendering: cart ----------
function renderCart() {
  const { lines, count, subtotal, delivery, total } = calculateTotals();

  cartItems.replaceChildren();
  lines.forEach(({ product, qty, lineTotal }) => {
    const li = el("li", "cart-item");
    li.dataset.id = product.id;

    const name = el("span", "cart-item-name", product.name);
    const lineEl = el("span", "cart-item-total", money.format(lineTotal));

    const each = el("span", "cart-item-each", money.format(product.price) + " each");

    const dec = el("button", "", "\u2212");
    dec.type = "button";
    dec.dataset.action = "dec";
    dec.setAttribute("aria-label", "Decrease quantity of " + product.name);
    const out = el("output", "", String(qty));
    const inc = el("button", "", "+");
    inc.type = "button";
    inc.dataset.action = "inc";
    inc.disabled = qty >= SETTINGS.maxQty;
    inc.setAttribute("aria-label", "Increase quantity of " + product.name);
    const qtyBox = el("span", "qty");
    qtyBox.append(dec, out, inc);

    const remove = el("button", "remove-btn", "Remove");
    remove.type = "button";
    remove.dataset.action = "remove";
    remove.setAttribute("aria-label", "Remove " + product.name + " from cart");

    li.append(name, lineEl, each, remove, qtyBox);
    cartItems.append(li);
  });

  const isEmpty = lines.length === 0;
  cartEmpty.hidden = !isEmpty;
  checkoutBtn.disabled = isEmpty;
  clearBtn.hidden = isEmpty;

  badge.textContent = String(count);
  badge.setAttribute("aria-label", count + (count === 1 ? " item" : " items") + " in cart");
  document.getElementById("sum-count").textContent = String(count);
  document.getElementById("sum-subtotal").textContent = money.format(subtotal);
  document.getElementById("sum-delivery").textContent = isEmpty ? money.format(0) : delivery === 0 ? "Free" : money.format(delivery);
  document.getElementById("sum-total").textContent = money.format(total);

  if (isEmpty) hint.textContent = "";
  else if (delivery === 0) hint.textContent = "You get free delivery.";
  else hint.textContent = "Add " + money.format(SETTINGS.freeDeliveryOver - subtotal) + " more for free delivery.";
}

// ---------- Modal: checkout preview ----------
function openCheckout() {
  const { lines, subtotal, delivery, total } = calculateTotals();
  if (lines.length === 0) return;

  const rows = document.getElementById("order-rows");
  rows.replaceChildren();
  lines.forEach(({ product, qty, lineTotal }) => {
    const tr = el("tr");
    tr.append(el("td", "", product.name), el("td", "num", String(qty)), el("td", "num", money.format(lineTotal)));
    rows.append(tr);
  });

  const foot = document.getElementById("order-foot");
  foot.replaceChildren();
  [["Subtotal", money.format(subtotal), ""], ["Delivery", delivery === 0 ? "Free" : money.format(delivery), ""], ["Total", money.format(total), "grand"]].forEach(
    ([label, value, cls]) => {
      const tr = el("tr", cls);
      const th = el("th", "", label);
      th.scope = "row";
      th.colSpan = 2;
      th.style.textAlign = "left";
      tr.append(th, el("td", "num", value));
      foot.append(tr);
    }
  );

  checkoutView.hidden = false;
  doneView.hidden = true;
  dialog.showModal();
}

function placeOrder() {
  const { count, total } = calculateTotals();
  document.getElementById("done-text").textContent =
    "Thanks! Your practice order of " + count + (count === 1 ? " item" : " items") + " (" + money.format(total) + ") is complete. Nothing was charged.";
  clearCart();
  checkoutView.hidden = true;
  doneView.hidden = false;
}

// ---------- Events ----------
grid.addEventListener("click", (event) => {
  const btn = event.target.closest(".add-btn");
  if (btn) addToCart(btn.dataset.id);
});

filters.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-category]");
  if (!btn) return;
  activeCategory = btn.dataset.category;
  renderFilters();
  renderProducts();
});

cartItems.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-action]");
  const item = event.target.closest(".cart-item");
  if (!btn || !item) return;
  const id = item.dataset.id;
  if (btn.dataset.action === "inc") changeQty(id, 1);
  else if (btn.dataset.action === "dec") changeQty(id, -1);
  else if (btn.dataset.action === "remove") removeFromCart(id);
});

clearBtn.addEventListener("click", clearCart);
checkoutBtn.addEventListener("click", openCheckout);
document.getElementById("back-btn").addEventListener("click", () => dialog.close());
document.getElementById("done-btn").addEventListener("click", () => dialog.close());
document.getElementById("place-btn").addEventListener("click", placeOrder);

// Clicking the dark area outside the box closes the modal.
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

// ---------- Start ----------
renderFilters();
renderProducts();
renderCart();
