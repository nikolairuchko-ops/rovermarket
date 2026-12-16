/**
 * ROVER MARKET role engine — UI capability resolver.
 *
 * This module is intentionally advisory: it builds navigation from the
 * authenticated user's active memberships and database permission registry.
 * Supabase RLS remains the authority for every read/write operation.
 */

const ROLE_MODULES = {
  buyer: [
    { key: "profile", title: "Профиль", description: "Личные данные и настройки", permission: "profile.read", implemented: true },
    { key: "orders", title: "Мои заказы", description: "История покупок и статусы", permission: null, implemented: false },
    { key: "cart", title: "Корзина", description: "Подготовка и оформление заказа", permission: null, implemented: false },
    { key: "saved", title: "Избранное", description: "Сохранённые товары и сравнение", permission: null, implemented: false },
    { key: "messages", title: "Общение", description: "Диалоги с продавцами", permission: null, implemented: false },
    { key: "returns", title: "Возвраты", description: "Запросы возврата и споры", permission: null, implemented: false }
  ],
  store_owner: [
    { key: "overview", title: "Обзор магазина", description: "Сводка показателей и задач", permission: "workspace.read", implemented: false },
    { key: "catalog", title: "Каталог", description: "Товары, цены и публикация", permission: "catalog.manage", implemented: false },
    { key: "inventory", title: "Склад", description: "Остатки и движение товаров", permission: "catalog.manage", implemented: false },
    { key: "orders", title: "Заказы", description: "Обработка и выполнение заказов", permission: "orders.manage", implemented: false },
    { key: "customers", title: "Клиенты", description: "Покупатели магазина", permission: "customers.read", implemented: false },
    { key: "analytics", title: "Аналитика", description: "Продажи и эффективность", permission: "analytics.read", implemented: false },
    { key: "payouts", title: "Выплаты", description: "Баланс и история выплат", permission: "payouts.read", implemented: false },
    { key: "team", title: "Команда", description: "Приглашения и роли сотрудников", permission: "workspace.manage_members", implemented: false },
    { key: "subscription", title: "Подписка", description: "Тариф и возможности магазина", permission: "subscription.manage", implemented: false }
  ],
  store_manager: [
    { key: "overview", title: "Обзор магазина", description: "Рабочие показатели", permission: "workspace.read", implemented: false },
    { key: "catalog", title: "Каталог", description: "Товары, цены и публикация", permission: "catalog.manage", implemented: false },
    { key: "orders", title: "Заказы", description: "Обработка заказов", permission: "orders.manage", implemented: false },
    { key: "customers", title: "Клиенты", description: "Покупатели магазина", permission: "customers.read", implemented: false },
    { key: "analytics", title: "Аналитика", description: "Рабочие показатели", permission: "analytics.read", implemented: false }
  ],
  catalog_manager: [
    { key: "catalog", title: "Каталог", description: "Товары, цены и остатки", permission: "catalog.manage", implemented: false }
  ],
  fulfillment_manager: [
    { key: "orders", title: "Заказы", description: "Сборка и выполнение заказов", permission: "orders.manage", implemented: false },
    { key: "customers", title: "Клиенты", description: "Данные клиентов магазина", permission: "customers.read", implemented: false }
  ],
  supplier_owner: [
    { key: "overview", title: "Обзор поставщика", description: "Состояние интеграций", permission: "workspace.read", implemented: false },
    { key: "connections", title: "Подключения", description: "XML, YML, CSV и API", permission: "supplier_connections.manage", implemented: false },
    { key: "sync", title: "Синхронизация", description: "Импорт товаров, цен и остатков", permission: "supplier_sync.run", implemented: false },
    { key: "team", title: "Команда", description: "Участники пространства", permission: "workspace.manage_members", implemented: false },
    { key: "subscription", title: "Подписка", description: "Тариф поставщика", permission: "subscription.manage", implemented: false }
  ],
  supplier_operator: [
    { key: "overview", title: "Обзор", description: "Состояние рабочего пространства", permission: "workspace.read", implemented: false },
    { key: "sync", title: "Синхронизация", description: "Запуск и контроль обмена", permission: "supplier_sync.run", implemented: false }
  ],
  support_agent: [
    { key: "cases", title: "Назначенные обращения", description: "Работа с доступными тикетами", permission: "support.case.read_assigned", implemented: false },
    { key: "replies", title: "Ответы клиентам", description: "Ответы по назначенным обращениям", permission: "support.case.reply_assigned", implemented: false }
  ],
  platform_admin: [
    { key: "users", title: "Пользователи", description: "Управление аккаунтами и доступом", permission: "platform.users.manage", implemented: false },
    { key: "moderation", title: "Модерация магазинов", description: "Проверка и контроль продавцов", permission: "platform.stores.moderate", implemented: false },
    { key: "billing", title: "Тарифы и платежи", description: "Тарифная сетка и биллинг", permission: "platform.billing.manage", implemented: false },
    { key: "support", title: "Поддержка", description: "Распределение обращений и SLA", permission: "platform.support.manage", implemented: false },
    { key: "security", title: "Безопасность", description: "Журнал действий и аудит", permission: "platform.security.audit", implemented: false }
  ]
};

export async function loadRoleContext(supabase, userId, preferredWorkspaceId = "") {
  if (!userId) throw new Error("Для загрузки ролей требуется авторизация.");

  const { data: memberships, error } = await supabase
    .from("workspace_members")
    .select("workspace_id, role_key, status, workspaces!inner(id, workspace_type, name, status)")
    .eq("user_id", userId)
    .eq("status", "active");

  if (error) throw error;

  const activeMemberships = (memberships || []).filter((membership) =>
    membership.workspaces &&
    membership.workspaces.status === "active"
  );

  const roleKeys = [...new Set(activeMemberships.map((membership) => membership.role_key))];
  const [rolesResult, permissionsResult] = await Promise.all([
    roleKeys.length
      ? supabase.from("roles").select("role_key,label,scope,description").in("role_key", roleKeys)
      : Promise.resolve({ data: [], error: null }),
    roleKeys.length
      ? supabase.from("role_permissions").select("role_key,permission_key").in("role_key", roleKeys)
      : Promise.resolve({ data: [], error: null })
  ]);

  if (rolesResult.error) throw rolesResult.error;
  if (permissionsResult.error) throw permissionsResult.error;

  const roleByKey = new Map((rolesResult.data || []).map((role) => [role.role_key, role]));
  const permissionsByRole = new Map();
  for (const row of permissionsResult.data || []) {
    if (!permissionsByRole.has(row.role_key)) permissionsByRole.set(row.role_key, new Set());
    permissionsByRole.get(row.role_key).add(row.permission_key);
  }

  const workspaces = activeMemberships.map((membership) => ({
    id: membership.workspace_id,
    type: membership.workspaces.workspace_type,
    name: membership.workspaces.name,
    roleKey: membership.role_key,
    role: roleByKey.get(membership.role_key) || {
      role_key: membership.role_key,
      label: membership.role_key,
      scope: "unknown",
      description: ""
    },
    permissions: permissionsByRole.get(membership.role_key) || new Set()
  }));

  const activeWorkspace =
    workspaces.find((workspace) => workspace.id === preferredWorkspaceId) ||
    workspaces[0] ||
    null;

  return { workspaces, activeWorkspace };
}

export function getRoleModules(workspace) {
  if (!workspace) return [];
  const modules = ROLE_MODULES[workspace.roleKey] || [];
  return modules
    .filter((module) => !module.permission || workspace.permissions.has(module.permission))
    .map((module) => ({
      ...module,
      available: module.implemented,
      entitled: !module.permission || workspace.permissions.has(module.permission)
    }));
}

export function hasPermission(workspace, permissionKey) {
  return Boolean(workspace && workspace.permissions.has(permissionKey));
}
