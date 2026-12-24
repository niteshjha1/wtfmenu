import { catalog, sheet } from "./catalog.mjs";
import { settings } from "./settings.js";
const $ = (id) => document.getElementById(id);
const money = (n) => "₹" + n.toLocaleString("en-IN");
const details = $("details"),
  pay = $("pay");
const field = (name) => details.elements.namedItem(name);
const method = pay.elements.method;
const key = "wdf-basket-v1";
let items = [],
  category = "All",
  basket = {},
  requestId;
try {
  basket = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
const photos = [
  [/cold coffee|coffee.*cold/i, "cold-coffee"],
  [/steamed.*momo/i, "steamed-paneer-momos"],
  [/momo/i, "kurkure-fried-momos"],
  [/margherita/i, "margherita"],
  [/pizza.*tandoori paneer/i, "tandoori-paneer"],
  [/pizza/i, "veggie-delight"],
  [/burger.*cheese/i, "cheese-melt-burger"],
  [/burger/i, "crispy-veg-burger"],
  [/sandwich/i, "grilled-cheese-sandwich"],
  [/fries/i, "peri-peri-fries"],
  [/pasta/i, "white-sauce-pasta"],
  [/cold coffee/i, "cold-coffee"],
];
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, label, action) {
  const b = el("button", text);
  b.type = "button";
  b.setAttribute("aria-label", label);
  b.onclick = action;
  return b;
}
const chosen = () => items.filter((i) => basket[i.id]);
const fee = () =>
  field("mode").value === "Delivery" ? settings.deliveryFee : 0;
const subtotal = () => chosen().reduce((s, i) => s + i.price * basket[i.id], 0);
const total = () => subtotal() + fee();
function update() {
  try {
    localStorage.setItem(key, JSON.stringify(basket));
  } catch {}
  const count = Object.values(basket).reduce((a, b) => a + b, 0);
  $("dock").hidden = !count;
  $("review").textContent =
    count +
    " item" +
    (count === 1 ? "" : "s") +
    " · " +
    money(subtotal()) +
    "     View cart →";
  $("checkout").textContent = "Checkout · " + money(total()) + " →";
  $("fee").textContent = fee() ? "Delivery fee included · " + money(fee()) : "";
}
function product(item, cart = false) {
  const { id, name, price, category } = item;
  const article = el("article"),
    info = el("div"),
    controls = el("div", null, "quantity");
  const amount = el("b");
  if (cart) info.append(el("small", category));
  info.append(el("strong", name), amount, controls);
  article.append(info);
  const photo = photos.find(([re]) => re.test(category + " " + name));
  if (photo && !cart) {
    const img = el("img");
    img.alt = "";
    img.loading = "lazy";
    img.src = "order/photos/" + photo[1] + ".webp";
    img.onerror = () => img.remove();
    article.append(img);
  }
  function draw() {
    const n = basket[id] || 0;
    amount.textContent = money(price * (cart ? n : 1));
    function change(delta) {
      const next = n + delta;
      if (next > 99) return;
      if (next) basket[id] = next;
      else delete basket[id];
      update();
      if (cart && !next) {
        article.remove();
        if (!chosen().length) show("browse");
      } else draw();
    }
    const add = button(n ? "＋" : "ADD ＋", "Add " + name, () => change(1));
    add.disabled = n === 99;
    controls.replaceChildren();
    if (n)
      controls.append(
        button("−", "Remove " + name, () => change(-1)),
        el("span", n),
      );
    controls.append(add);
  }
  draw();
  return article;
}
function render() {
  const q = $("search").value.toLowerCase().trim();
  const root = $("products");
  root.replaceChildren();
  const groups = new Map();
  for (const i of items) {
    if (category !== "All" && category !== i.category) continue;
    if (
      !q
        .split(/\s+/)
        .every((word) =>
          (i.category + " " + i.name).toLowerCase().includes(word),
        )
    )
      continue;
    if (!groups.has(i.category)) {
      const grid = el("div", null, "grid");
      groups.set(i.category, grid);
      root.append(el("h2", i.category), grid);
    }
    groups.get(i.category).append(product(i));
  }
  if (!groups.size)
    root.append(el("p", "No dishes found. Try another name or choose All."));
}
function filter(value) {
  category = value;
  for (const btn of $("categories").children)
    btn.setAttribute("aria-pressed", btn.textContent === value);
  render();
  window.scrollTo(0, 0);
}
$("search").oninput = () => {
  filter("All");
  $("categories").scrollLeft = 0;
};
async function load() {
  let cached = false;
  try {
    const response = await fetch(sheet, {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
      credentials: "omit",
    });
    if (!response.ok) throw Error();
    items = catalog(await response.text());
  } catch {
    cached = true;
    items = catalog(await (await fetch("order/menu.csv")).text());
  }
  basket = Object.fromEntries(
    items
      .filter(
        (i) =>
          Number.isInteger(basket[i.id]) &&
          basket[i.id] > 0 &&
          basket[i.id] <= 99,
      )
      .map((i) => [i.id, basket[i.id]]),
  );
  $("status").textContent =
    (cached ? "Saved menu · Confirm prices with staff. " : "") +
    items.length +
    " choices · Photos are illustrative";
  for (const c of new Set(["All", ...items.map((i) => i.category)])) {
    const btn = button(c, c, () => {
      filter(c);
      btn.scrollIntoView({ block: "nearest", inline: "center" });
    });
    $("categories").append(btn);
  }
  filter("All");
  update();
}
let scroll = 0;
function show(page) {
  if (!$("browse").hidden) scroll = window.scrollY;
  for (const id of ["browse", "cart", "payment"]) $(id).hidden = id !== page;
  if (page === "cart")
    $("lines").replaceChildren(...chosen().map((i) => product(i, true)));
  if (page === "browse") render();
  window.scrollTo(0, page === "browse" ? scroll : 0);
}
$("review").onclick = () => show("cart");
for (const b of document.querySelectorAll(".back"))
  b.onclick = () => show("browse");
$("edit").onclick = () => show("cart");
if (settings.delivery) field("mode").add(new Option("Delivery"));
field("mode").onchange = () => {
  const mode = field("mode").value;
  $("location").hidden = mode === "Pickup";
  field("location").required = mode !== "Pickup";
  field("location").pattern = ".*\\S.*";
  field("location").value = "";
  $("location").firstElementChild.textContent =
    mode === "Delivery" ? "Delivery address" : "Table number";
  update();
};
$("qr").onerror = () => {
  $("qr").hidden = true;
  $("hint").textContent =
    "QR unavailable. Choose pay in person or contact the restaurant.";
};
if (settings.qr || settings.upi) method.add(new Option("UPI"));
method.onchange = () => {
  $("upi").hidden = method.value !== "UPI";
  pay.elements.utr.disabled = $("upi").hidden;
  pay.elements.utr.required = !$("upi").hidden;
};
method.onchange();
details.onsubmit = (e) => {
  e.preventDefault();
  if (!chosen().length) return;
  requestId = crypto.randomUUID();
  pay.reset();
  method.onchange();
  $("total").textContent = money(total());
  $("summary").textContent =
    chosen()
      .map((i) => basket[i.id] + " × " + i.category + " · " + i.name)
      .join("\n") + (fee() ? "\nDelivery · " + money(fee()) : "");
  if (settings.qr) {
    $("qr").src = settings.qr;
    $("qr").hidden = false;
  }
  if (settings.upi) {
    $("launch").hidden = false;
    $("launch").href =
      "upi://pay?" +
      new URLSearchParams({
        pa: settings.upi,
        pn: "Wht D Fork",
        am: total().toFixed(2),
        cu: "INR",
        tn: "WDF " + requestId.slice(0, 8),
      });
  }
  $("submit").textContent = settings.endpoint
    ? "Submit order →"
    : "Continue to WhatsApp →";
  $("hint").textContent = settings.endpoint
    ? "The restaurant will confirm your order."
    : "Send the prepared message in WhatsApp to request your order. Wait for restaurant confirmation.";
  show("payment");
};
pay.onsubmit = async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(details));
  const payment = Object.fromEntries(new FormData(pay));
  const lines = chosen().map((i) => ({ id: i.id, quantity: basket[i.id] }));
  if (!settings.endpoint) {
    const msg = [
      "Wht D Fork · " + requestId.slice(0, 8),
      data.mode + " " + data.location,
      data.customer + " · " + data.phone,
      ...chosen().map(
        (i) =>
          basket[i.id] +
          " × " +
          i.category +
          " · " +
          i.name +
          " " +
          money(i.price * basket[i.id]),
      ),
      fee() ? "Delivery " + money(fee()) : "",
      "Total " + money(total()),
      data.notes ? "Notes: " + data.notes : "",
      payment.utr
        ? "UPI pending verification · UTR " + payment.utr
        : payment.method,
      "Please confirm availability and total.",
    ]
      .filter(Boolean)
      .join("\n");
    $("hint").textContent =
      "Send the message in WhatsApp. If you already sent it, wait for confirmation before ordering again.";
    location.href =
      "https://wa.me/" +
      window.SITE_CONFIG.whatsappNumber +
      "?text=" +
      encodeURIComponent(msg);
    return;
  }
  $("submit").disabled = true;
  $("edit").disabled = true;
  try {
    const response = await fetch(settings.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId,
        lines,
        ...data,
        ...payment,
        total: total(),
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error();
    const { orderId } = await response.json();
    if (!orderId) throw Error();
    basket = {};
    update();
    $("payment").replaceChildren(
      el("h1", "Order received"),
      el("p", "Reference " + orderId + " · Awaiting restaurant confirmation."),
      button("Back to menu", "Back to menu", () => location.reload()),
    );
  } catch {
    $("hint").textContent =
      "Could not confirm submission. Check with the restaurant before retrying. Do not pay again.";
    $("submit").disabled = false;
    $("edit").disabled = false;
  }
};
load().catch(() => {
  $("status").textContent =
    "Menu unavailable. Please reload or use the classic menu.";
});
