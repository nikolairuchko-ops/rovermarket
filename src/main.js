import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";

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
    const response = await fetch("./.netlify/functions/products", { headers: { Accept: "application/json" } });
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


// ROVER IDENTITY — public publishable key is intentionally used in the browser.
// Authorization is enforced by Supabase RLS and database functions, never by UI state.
const SUPABASE_URL = "https://qyzeuoqovucxqbrffmgn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_oxyLpeaJrUy_K_ASKiYmWA_Ig6MG9h6";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
const accountDrawer = $("#accountDrawer");
const accountMessage = $("#accountMessage");
let activeWorkspaceId = localStorage.getItem("rover-market:workspace") || "";

function accountNotice(message, isError = false) {
  accountMessage.textContent = message;
  accountMessage.classList.toggle("error", isError);
}
function setAuthTab(tab) {
  document.querySelectorAll("[data-auth-tab]").forEach((button) => button.classList.toggle("active", button.dataset.authTab === tab));
  $("#loginForm").hidden = tab !== "login";
  $("#signupForm").hidden = tab !== "signup";
  accountNotice("");
}
function showAccount(user) {
  $("#authGuest").hidden = Boolean(user);
  $("#authUser").hidden = !user;
  $("#passwordRecovery").hidden = true;
  if (user) {
    const display = user.user_metadata?.full_name || user.email?.split("@")[0] || "Користувач";
    $("#accountName").textContent = display;
    $("#accountEmail").textContent = user.email || "";
    $("#accountAvatar").textContent = display.trim().charAt(0).toUpperCase() || "R";
    $("#profileName").value = display;
    loadAccountData(user);
  }
}
async function loadAccountData(user) {
  const [profileResult, membershipsResult] = await Promise.all([
    supabase.from("profiles").select("display_name,phone,locale").eq("user_id", user.id).maybeSingle(),
    supabase.from("workspace_members").select("workspace_id,role_key,status,workspaces(id,workspace_type,name,status)").eq("user_id", user.id).eq("status", "active")
  ]);
  if (profileResult.error) accountNotice("Не вдалося завантажити профіль: " + profileResult.error.message, true);
  if (profileResult.data) {
    $("#profileName").value = profileResult.data.display_name || user.user_metadata?.full_name || "";
    $("#profilePhone").value = profileResult.data.phone || "";
  }
  const host = $("#workspaceList");
  if (membershipsResult.error) {
    host.innerHTML = '<p class="fine">Не вдалося завантажити робочі простори. Перевірте політики доступу.</p>';
    accountNotice("Помилка доступу до робочих просторів: " + membershipsResult.error.message, true);
    return;
  }
  const spaces = (membershipsResult.data || []).filter((m) => m.workspaces);
  if (!spaces.length) {
    host.innerHTML = '<p class="fine">Робочі простори поки не знайдені. Особистий простір покупця має створюватися під час реєстрації.</p>';
    return;
  }
  if (!spaces.some((m) => m.workspace_id === activeWorkspaceId)) activeWorkspaceId = spaces[0].workspace_id;
  localStorage.setItem("rover-market:workspace", activeWorkspaceId);
  host.innerHTML = spaces.map((m) => {
    const w = m.workspaces;
    const type = w.workspace_type === "store" ? "Магазин" : w.workspace_type === "supplier" ? "Постачальник" : w.workspace_type === "platform" ? "Платформа" : "Покупець";
    return '<button type="button" class="workspace-choice ' + (w.id === activeWorkspaceId ? "selected" : "") + '" data-workspace="' + escapeHtml(w.id) + '"><span><strong>' + escapeHtml(w.name) + '</strong><small>' + type + ' · ' + escapeHtml(m.role_key) + '</small></span><span aria-hidden="true">' + (w.id === activeWorkspaceId ? "✓" : "→") + '</span></button>';
  }).join("");
}
$("#openAccount").addEventListener("click", async () => {
  accountDrawer.hidden = false;
  $("#closeAccount").focus();
  accountNotice("");
  const { data: { user } } = await supabase.auth.getUser();
  showAccount(user);
});
$("#closeAccount").addEventListener("click", () => { accountDrawer.hidden = true; $("#openAccount").focus(); });
accountDrawer.addEventListener("click", (event) => { if (event.target === accountDrawer) accountDrawer.hidden = true; });
document.querySelectorAll("[data-auth-tab]").forEach((button) => button.addEventListener("click", () => setAuthTab(button.dataset.authTab)));
$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  const { data, error } = await supabase.auth.signInWithPassword({ email: $("#loginEmail").value.trim(), password: $("#loginPassword").value });
  button.disabled = false;
  if (error) return accountNotice(error.message, true);
  showAccount(data.user);
  accountNotice("Ви успішно увійшли.");
});
$("#signupForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  const fullName = $("#signupName").value.trim();
  const { data, error } = await supabase.auth.signUp({
    email: $("#signupEmail").value.trim(),
    password: $("#signupPassword").value,
    options: { emailRedirectTo: new URL("./", window.location.href).toString(), data: { full_name: fullName } }
  });
  button.disabled = false;
  if (error) return accountNotice(error.message, true);
  if (data.session) {
    await supabase.from("profiles").update({ display_name: fullName }).eq("user_id", data.user.id);
    showAccount(data.user);
    accountNotice("Акаунт створено. Ви увійшли.");
  } else {
    accountNotice("Перевірте пошту та підтвердіть email. Після підтвердження увійдіть у свій акаунт.");
  }
});
$("#forgotPassword").addEventListener("click", async () => {
  const email = $("#loginEmail").value.trim();
  if (!email) return accountNotice("Спочатку введіть email у полі входу.", true);
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: new URL("./", window.location.href).toString() });
  accountNotice(error ? error.message : "Якщо адреса зареєстрована, на неї надіслано лист для відновлення пароля.", Boolean(error));
});
$("#recoveryForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const { error } = await supabase.auth.updateUser({ password: $("#newPassword").value });
  if (error) return accountNotice(error.message, true);
  $("#passwordRecovery").hidden = true;
  accountNotice("Пароль успішно оновлено.");
});
$("#profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return accountNotice("Потрібно увійти в акаунт.", true);
  const patch = { display_name: $("#profileName").value.trim(), phone: $("#profilePhone").value.trim() || null, updated_at: new Date().toISOString() };
  const { error } = await supabase.from("profiles").update(patch).eq("user_id", user.id);
  if (error) return accountNotice(error.message, true);
  accountNotice("Профіль збережено.");
  $("#accountName").textContent = patch.display_name || user.email;
});
$("#workspaceType").addEventListener("change", () => {
  const supplier = $("#workspaceType").value === "supplier";
  $("#publicNameLabel").hidden = supplier;
  $("#workspacePublicName").hidden = supplier;
  $("#workspacePublicName").required = !supplier;
});
$("#workspaceForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return accountNotice("Потрібно увійти в акаунт.", true);
  const type = $("#workspaceType").value;
  const name = $("#workspaceName").value.trim();
  const publicName = type === "store" ? ($("#workspacePublicName").value.trim() || name) : null;
  const button = event.submitter;
  button.disabled = true;
  const { data, error } = await supabase.rpc("create_workspace", { p_workspace_type: type, p_name: name, p_public_name: publicName });
  button.disabled = false;
  if (error) return accountNotice(error.message, true);
  activeWorkspaceId = data;
  localStorage.setItem("rover-market:workspace", data);
  $("#workspaceForm").reset();
  await loadAccountData(user);
  accountNotice(type === "store" ? "Магазин створено. Профіль магазину очікує перевірки перед повноцінним запуском." : "Простір постачальника створено.");
});
$("#workspaceList").addEventListener("click", async (event) => {
  const choice = event.target.closest("[data-workspace]");
  if (!choice) return;
  activeWorkspaceId = choice.dataset.workspace;
  localStorage.setItem("rover-market:workspace", activeWorkspaceId);
  const { data: { user } } = await supabase.auth.getUser();
  if (user) await loadAccountData(user);
  accountNotice("Активний робочий простір змінено.");
});
$("#logoutButton").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return accountNotice(error.message, true);
  activeWorkspaceId = "";
  localStorage.removeItem("rover-market:workspace");
  showAccount(null);
  setAuthTab("login");
  accountNotice("Ви вийшли з акаунта.");
});
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    $("#authGuest").hidden = true;
    $("#authUser").hidden = true;
    $("#passwordRecovery").hidden = false;
    accountDrawer.hidden = false;
    accountNotice("Введіть новий пароль.");
    return;
  }
  if (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
    if (!accountDrawer.hidden || event === "SIGNED_OUT") showAccount(session?.user || null);
  }
});
(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session && !accountDrawer.hidden) showAccount(session.user);
})();
