import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
import { getRoleModules, loadRoleContext } from "./identity/role-engine.js";

const SUPABASE_URL = "https://qyzeuoqovucxqbrffmgn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_oxyLpeaJrUy_K_ASKiYmWA_Ig6MG9h6";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

const $ = (selector) => document.querySelector(selector);
const state = { user: null, context: { workspaces: [], activeWorkspace: null }, busy: false };

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function message(target, text, isError = false) {
  const element = $(target);
  if (!element) return;
  element.textContent = text || "";
  element.classList.toggle("is-error", Boolean(isError));
}

function setAuthMode(mode) {
  const signup = mode === "signup";
  $("#nameField").hidden = !signup;
  $("#fullName").required = signup;
  $("#password").autocomplete = signup ? "new-password" : "current-password";
  $("#authSubmit").textContent = signup ? "Створити акаунт" : "Увійти";
  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.authMode === mode);
  });
  message("#authMessage", "");
}

function roleTypeLabel(type) {
  return ({ personal: "Покупець", store: "Магазин", supplier: "Постачальник", platform: "Платформа" })[type] || "Простір";
}

function renderWorkspaceList() {
  const host = $("#workspaceList");
  const active = state.context.activeWorkspace;
  if (!state.context.workspaces.length) {
    host.innerHTML = '<p class="muted">Рабочие пространства не найдены. Обновите страницу или обратитесь в поддержку.</p>';
    $("#activeWorkspace").textContent = "";
    return;
  }

  host.innerHTML = state.context.workspaces.map((workspace) => {
    const selected = workspace.id === active?.id;
    return `<article class="workspace-card ${selected ? "is-active" : ""}">
      <div class="workspace-card-head">
        <div><h3>${escapeHtml(workspace.name)}</h3>
          <p class="workspace-type">${escapeHtml(roleTypeLabel(workspace.type))}</p>
          <p>${escapeHtml(workspace.role.label)} · ${escapeHtml(workspace.role.scope)}</p>
        </div>
        <button type="button" class="button ${selected ? "primary" : "secondary"}" data-select-workspace="${escapeHtml(workspace.id)}" ${selected ? "disabled" : ""}>${selected ? "Активно" : "Открыть"}</button>
      </div>
    </article>`;
  }).join("");

  $("#activeWorkspace").textContent = active
    ? `Текущий контекст: ${active.name} · роль «${active.role.label}»`
    : "";
}

function renderRoleDashboard() {
  const host = $("#roleDashboard");
  const workspace = state.context.activeWorkspace;
  if (!workspace) {
    host.innerHTML = '<p class="muted">Выберите рабочее пространство.</p>';
    return;
  }

  const modules = getRoleModules(workspace);
  const moduleMarkup = modules.length ? modules.map((module) => `<article class="role-module">
    <div class="role-module-copy"><h3>${escapeHtml(module.title)}</h3><p>${escapeHtml(module.description)}</p></div>
    <span class="module-status ${module.available ? "is-ready" : "is-planned"}">${module.available ? "Базовый доступ" : "Следующий этап"}</span>
  </article>`).join("") : '<p class="muted">Для этой роли пока нет опубликованных модулей.</p>';

  host.innerHTML = `<div class="role-dashboard-head">
      <div><p class="eyebrow">АКТИВНАЯ РОЛЬ</p><h3>${escapeHtml(workspace.role.label)}</h3>
      <p class="muted">${escapeHtml(workspace.role.description || "Рабочее пространство ROVER MARKET")}</p></div>
      <span class="role-scope">${escapeHtml(workspace.role.scope)}</span>
    </div>
    <div class="role-module-grid">${moduleMarkup}</div>
    <p class="role-security-note">Показ модулей учитывает назначенные права. Каждая операция дополнительно проверяется Supabase RLS; выбор роли в интерфейсе сам по себе не предоставляет доступ.</p>`;
}

async function refreshContext(preferredWorkspaceId = "") {
  if (!state.user) return;
  const result = await loadRoleContext(supabase, state.user.id, preferredWorkspaceId);
  state.context = result;
  if (result.activeWorkspace) {
    localStorage.setItem("rover-market:workspace", result.activeWorkspace.id);
  } else {
    localStorage.removeItem("rover-market:workspace");
  }
  renderWorkspaceList();
  renderRoleDashboard();
}

async function loadProfile() {
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name,phone,locale")
    .eq("user_id", state.user.id)
    .maybeSingle();

  if (error) throw error;
  $("#profileName").value = data?.display_name || state.user.user_metadata?.full_name || "";
  $("#profilePhone").value = data?.phone || "";
  $("#profileLocale").value = data?.locale || "uk";
  $("#greetingName").textContent = $("#profileName").value || state.user.email || "користувачу";
  $("#userEmail").textContent = state.user.email || "";
  $("#emailNotice").hidden = Boolean(state.user.email_confirmed_at);
  if (!state.user.email_confirmed_at) {
    $("#emailNotice").textContent = "Підтвердіть адресу електронної пошти, щоб надалі використовувати захищені функції платформи.";
  }
}

async function showDashboard(user) {
  state.user = user || null;
  $("#authPanel").hidden = Boolean(user);
  $("#dashboard").hidden = !user;
  if (!user) {
    state.context = { workspaces: [], activeWorkspace: null };
    return;
  }

  try {
    await Promise.all([loadProfile(), refreshContext(localStorage.getItem("rover-market:workspace") || "")]);
  } catch (error) {
    message("#workspaceMessage", `Не вдалося завантажити дані акаунта: ${error.message}`, true);
  }
}

document.querySelectorAll("[data-auth-mode]").forEach((button) =>
  button.addEventListener("click", () => setAuthMode(button.dataset.authMode))
);

$("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (state.busy) return;
  state.busy = true;
  $("#authSubmit").disabled = true;
  const mode = document.querySelector("[data-auth-mode].is-active")?.dataset.authMode || "signin";
  const email = $("#email").value.trim();
  const password = $("#password").value;

  try {
    if (mode === "signup") {
      const fullName = $("#fullName").value.trim();
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: window.location.origin + "/", data: { full_name: fullName } }
      });
      if (error) throw error;
      if (data.session && data.user) {
        await showDashboard(data.user);
        message("#authMessage", "Акаунт створено. Особистий простір покупця підготовлено.");
      } else {
        message("#authMessage", "Перевірте пошту та підтвердіть адресу. Після цього увійдіть до ROVER MARKET.");
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await showDashboard(data.user);
      message("#authMessage", "Ви успішно увійшли.");
    }
  } catch (error) {
    message("#authMessage", error.message || "Не вдалося виконати запит.", true);
  } finally {
    state.busy = false;
    $("#authSubmit").disabled = false;
  }
});

$("#forgotPassword").addEventListener("click", async () => {
  const email = $("#email").value.trim();
  if (!email) return message("#authMessage", "Спочатку введіть електронну пошту.", true);
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + "/"
  });
  message("#authMessage", error
    ? error.message
    : "Якщо адреса зареєстрована, на неї надіслано лист для відновлення пароля.", Boolean(error));
});

$("#recoveryForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const { error } = await supabase.auth.updateUser({ password: $("#newPassword").value });
  if (error) return message("#authMessage", error.message, true);
  $("#recoveryForm").hidden = true;
  message("#authMessage", "Пароль успішно оновлено.");
});

$("#profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.user) return message("#profileMessage", "Потрібно увійти до акаунта.", true);
  const patch = {
    display_name: $("#profileName").value.trim(),
    phone: $("#profilePhone").value.trim() || null,
    locale: $("#profileLocale").value
  };
  const { error } = await supabase.from("profiles").update(patch).eq("user_id", state.user.id);
  if (error) return message("#profileMessage", error.message, true);
  $("#greetingName").textContent = patch.display_name || state.user.email || "користувачу";
  message("#profileMessage", "Профіль збережено.");
});

$("#workspaceForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.user) return message("#workspaceMessage", "Потрібно увійти до акаунта.", true);
  const button = event.submitter;
  button.disabled = true;
  const type = $("#workspaceType").value;
  const name = $("#workspaceName").value.trim();
  const publicName = type === "store" ? ($("#publicName").value.trim() || name) : null;
  try {
    const { data, error } = await supabase.rpc("create_workspace", {
      p_workspace_type: type, p_name: name, p_public_name: publicName
    });
    if (error) throw error;
    await refreshContext(data);
    $("#workspaceForm").reset();
    message("#workspaceMessage", type === "store"
      ? "Простір магазину створено. Перед початком продажів потрібна перевірка."
      : "Простір постачальника створено. Інтеграції будуть підключені на наступному етапі.");
  } catch (error) {
    message("#workspaceMessage", error.message || "Не вдалося створити простір.", true);
  } finally {
    button.disabled = false;
  }
});

$("#workspaceType").addEventListener("change", () => {
  const supplier = $("#workspaceType").value === "supplier";
  $("#publicNameField").hidden = supplier;
  $("#publicName").required = !supplier;
});

$("#workspaceList").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-select-workspace]");
  if (!button || !state.user) return;
  try {
    await refreshContext(button.dataset.selectWorkspace);
    message("#workspaceMessage", "Робочий простір змінено.");
  } catch (error) {
    message("#workspaceMessage", error.message || "Не вдалося перемкнути простір.", true);
  }
});

$("#signOut").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return message("#authMessage", error.message, true);
  localStorage.removeItem("rover-market:workspace");
  await showDashboard(null);
  setAuthMode("signin");
});

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    $("#authPanel").hidden = false;
    $("#dashboard").hidden = true;
    $("#recoveryForm").hidden = false;
    message("#authMessage", "Введіть новий пароль.");
    return;
  }
  if (event === "SIGNED_OUT") {
    showDashboard(null);
    return;
  }
  if ((event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "USER_UPDATED") && session?.user) {
    showDashboard(session.user);
  }
});

(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) await showDashboard(session.user);
  else {
    $("#authPanel").hidden = false;
    $("#dashboard").hidden = true;
  }
  $("#year").textContent = String(new Date().getFullYear());
})();
