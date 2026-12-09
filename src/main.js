const DEMO_PRODUCTS = [
  { id: "demo-1", name: "Бездротові навушники", category: "audio", description: "Щоденне аудіо, мікрофон і компактний зарядний кейс.", price_amount: 1299, currency: "UAH", image_url: "", partner_url: "", partner_name: "" },
  { id: "demo-2", name: "Розумна камера Wi-Fi", category: "smart", description: "Відеоспостереження для дому з керуванням зі смартфона.", price_amount: 1499, currency: "UAH", image_url: "", partner_url: "", partner_name: "" },
  { id: "demo-3", name: "Портативна зарядна станція", category: "power", description: "Резервне живлення для мобільних пристроїв та техніки.", price_amount: 5999, currency: "UAH", image_url: "", partner_url: "", partner_name: "" },
  { id: "demo-4", name: "GaN зарядний адаптер", category: "power", description: "Компактний адаптер швидкого заряджання USB-C.", price_amount: 799, currency: "UAH", image_url: "", partner_url: "", partner_name: "" },
  { id: "demo-5", name: "Розумна розетка", category: "smart", description: "Дистанційне керування живленням і розклад роботи.", price_amount: 499, currency: "UAH", image_url: "", partner_url: "", partner_name: "" },
  { id: "demo-6", name: "Автомобільний тримач", category: "mobile", description: "Зручне кріплення смартфона для поїздок.", price_amount: 399, currency: "UAH", image_url: "", partner_url: "", partner_name: "" }
];

const CATEGORY_LABELS = { audio: "Аудіо", smart: "Розумний дім", power: "Живлення", mobile: "Мобільні аксесуари" };
const ICONS = { audio: "🎧", smart: "📷", power: "🔋", mobile: "📱" };
const $ = (selector) => document.querySelector(selector);
const safeRead = () => {
  try {
    const value = JSON.parse(localStorage.getItem("rover-market:saved") || "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch { return []; }
};

let products = DEMO_PRODUCTS;
let saved = safeRead();

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function formatPrice(product) {
  if (product.price_amount == null || !Number.isFinite(Number(product.price_amount))) return "Ціну уточнюйте";
  try {
    return new Intl.NumberFormat("uk-UA", { style: "currency", currency: product.currency || "UAH", maximumFractionDigits: 0 }).format(Number(product.price_amount));
  } catch { return `${product.price_amount} ${product.currency || "UAH"}`; }
}
function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("visible");
  window.setTimeout(() => element.classList.remove("visible"), 2400);
}
function renderProducts() {
  const query = $("#search").value.trim().toLocaleLowerCase("uk");
  const category = $("#category").value;
  const visible = products.filter((product) => (category === "all" || product.category === category) &&
    `${product.name} ${product.description || ""}`.toLocaleLowerCase("uk").includes(query));
  $("#resultCount").textContent = `${visible.length} товарів`;
  $("#products").innerHTML = visible.length ? visible.map((product) => {
    const id = escapeHtml(String(product.id));
    const categoryLabel = CATEGORY_LABELS[product.category] || "Інше";
    const icon = ICONS[product.category] || "✨";
    const image = product.image_url && /^https:\/\//i.test(product.image_url)
      ? `<img src="${escapeHtml(product.image_url)}" alt="" loading="lazy" />`
      : `<span aria-hidden="true">${icon}</span>`;
    const partner = String(product.id).startsWith("demo-") ? "Демонстраційні дані · ціна не підтверджена" : (product.partner_name ? `Партнер: ${escapeHtml(product.partner_name)}` : "Джерело товару не підключено");
    return `<article class="product-card"><div class="product-visual">${image}</div><div class="product-body"><span class="tag">${escapeHtml(categoryLabel)}</span><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description || "Опис буде додано.")}</p><div class="price">${escapeHtml(formatPrice(product))}</div><div class="card-actions"><button class="button primary save-button" data-save="${id}">${saved.includes(String(product.id)) ? "Збережено ✓" : "Зберегти"}</button>${product.partner_url && /^https:\/\//i.test(product.partner_url) ? `<a class="button secondary" href="${escapeHtml(product.partner_url)}" target="_blank" rel="noopener noreferrer sponsored">До продавця ↗</a>` : '<button class="button secondary" disabled title="Партнерське посилання ще не налаштовано">Продавець</button>'}</div><small class="fine">${partner}</small></div></article>`;
  }).join("") : '<p class="empty-state">Нічого не знайдено. Спробуйте змінити пошук або категорію.</p>';
}
function persist() {
  localStorage.setItem("rover-market:saved", JSON.stringify(saved));
  $("#savedCount").textContent = String(saved.length);
  const savedProducts = saved.map((id) => products.find((product) => String(product.id) === id)).filter(Boolean);
  $("#savedItems").innerHTML = savedProducts.length ? savedProducts.map((product) =>
    `<div class="saved-item"><span>${ICONS[product.category] || "✨"} ${escapeHtml(product.name)}<small>${escapeHtml(formatPrice(product))}</small></span><button class="remove-button" data-remove="${escapeHtml(String(product.id))}">Видалити</button></div>`
  ).join("") : '<p class="empty-state">Поки що нічого не збережено.</p>';
}
async function loadProducts() {
  try {
    const response = await fetch("/.netlify/functions/products", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Catalog API unavailable");
    const payload = await response.json();
    if (Array.isArray(payload.products) && payload.products.length) products = payload.products;
  } catch {
    // The local demo catalog keeps the storefront usable until Supabase is configured.
  }
  renderProducts();
  persist();
}

$("#search").addEventListener("input", renderProducts);
$("#category").addEventListener("change", renderProducts);
$("#products").addEventListener("click", (event) => {
  const button = event.target.closest("[data-save]");
  if (!button) return;
  const id = button.dataset.save;
  saved = saved.includes(id) ? saved.filter((item) => item !== id) : [...saved, id];
  persist();
  renderProducts();
  toast(saved.includes(id) ? "Товар збережено" : "Товар видалено зі списку");
});
$("#savedItems").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  saved = saved.filter((id) => id !== button.dataset.remove);
  persist();
  renderProducts();
});
const drawer = $("#savedDrawer");
$("#openList").addEventListener("click", () => { drawer.hidden = false; $("#closeList").focus(); });
$("#closeList").addEventListener("click", () => { drawer.hidden = true; $("#openList").focus(); });
drawer.addEventListener("click", (event) => { if (event.target === drawer) drawer.hidden = true; });
$("#clearList").addEventListener("click", () => { saved = []; persist(); renderProducts(); toast("Список очищено"); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !drawer.hidden) drawer.hidden = true; });
$("#year").textContent = String(new Date().getFullYear());
renderProducts();
persist();
loadProducts();
