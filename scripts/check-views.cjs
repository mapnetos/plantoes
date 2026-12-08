/* Verificação de renderização das views EJS com dados fictícios. */
const path = require("node:path");
const ejs = require("ejs");

const views = path.resolve(__dirname, "..", "views");

const employee = {
  id: "emp-1",
  name: "François",
  shortName: "François",
  email: "francois@example.com",
  phone: "(11) 99999-9999",
  sector: "Equipe A",
  color: "#0f766e",
  rotationOrder: 1,
  active: true,
  notes: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  _count: { assignments: 5 },
};

const secondEmployee = {
  ...employee,
  id: "emp-2",
  name: "Técnico 2",
  shortName: "Técnico 2",
  email: null,
  phone: null,
  sector: "Equipe B",
  color: "#2563eb",
  rotationOrder: 2,
};

const thirdEmployee = {
  ...employee,
  id: "emp-3",
  name: "Diniz",
  shortName: "Diniz",
  email: null,
  phone: null,
  sector: "Equipe A",
  color: "#b45309",
  rotationOrder: 3,
  active: false,
};

const employees = [employee, secondEmployee, thirdEmployee];

const assignment = {
  id: "asg-1",
  weekStart: new Date("2026-12-07T00:00:00.000Z"),
  employeeId: employee.id,
  source: "ROTATION",
  notes: null,
  createdByEmail: null,
  updatedByEmail: null,
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
  employee,
};

const settings = {
  id: 1,
  companyName: "Empresa Exemplo",
  anchorDate: new Date("2026-11-30T00:00:00.000Z"),
  anchorEmployeeId: employee.id,
  handoffTime: "12:00",
  avoidSameSector: true,
  createdAt: new Date("2026-11-30T00:00:00.000Z"),
  updatedAt: new Date("2026-11-30T00:00:00.000Z"),
  anchorEmployee: employee,
};

const user = {
  id: "usr-1",
  name: "Administrador",
  email: "admin@example.com",
  role: "ADMIN",
  active: true,
  mustChangePassword: false,
  failedLoginCount: 0,
  lockedUntil: null,
  lastLoginAt: new Date("2026-12-08T10:00:00.000Z"),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const week = {
  weekStart: "2026-12-07",
  days: Array.from({ length: 7 }, (_, index) => ({
    isoDate: `2026-12-${String(7 + index).padStart(2, "0")}`,
    day: 7 + index,
    inMonth: true,
    isToday: index === 1,
    isWeekend: index >= 5,
    weekStart: "2026-12-07",
  })),
  employee,
};

const common = {
  appName: "Plantões",
  companyName: "Empresa Exemplo",
  appVersion: "1.0.0",
  currentYear: 2026,
  todayISO: "2026-12-08",
  currentPath: "/dashboard",
  flash: null,
  roleLabels: { ADMIN: "Administrador", EDITOR: "Editor", VIEWER: "Visualizador" },
  monthLabels: [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ],
  appUrl: "http://localhost:3000",
  year: 2026,
  cspNonce: "nonce",
  csrfToken: "csrf-token",
  currentUser: user,
  formatDateBR: (value) => String(value),
  formatDateLongBR: (value) => String(value),
  formatDateTimeBR: (value) => String(value),
  formatTimeBR: (value) => String(value),
  formatWeekdayBR: (value) => String(value),
  monthLabel: (value) => `Mês ${value}`,
  weekRangeLabel: (start, time) => `${start} até ${time}`,
  weekRangeShort: (start) => `${start}`,
  contrastColor: () => "#ffffff",
};

const pages = [
  [
    "dashboard/index.ejs",
    {
      title: "Visão geral",
      current: assignment,
      upcoming: [
        { assignment, weekStartISO: "2026-12-14", endISO: "2026-12-20" },
        {
          assignment: { ...assignment, source: "MANUAL", notes: "Troca acordada" },
          weekStartISO: "2026-12-21",
          endISO: "2026-12-27",
        },
      ],
      settings,
      handoffDate: new Date("2026-12-13T15:00:00.000Z"),
      handoffTime: "12:00",
      activeEmployees: [employee, secondEmployee],
      totalEmployees: employees.length,
      onboarding: false,
      currentWeekISO: "2026-12-07",
      currentEndISO: "2026-12-13",
      currentEndLabel: "domingo",
    },
  ],
  [
    "calendar/month.ejs",
    {
      title: "Calendário",
      year: 2026,
      month: 12,
      weeks: [week],
      weekEmployees: { "2026-12-07": employee },
      summary: [{ employee, weeks: 2, firstWeek: "2026-12-07", lastWeek: "2026-12-14" }],
      gridStart: "2026-11-30",
      gridEnd: "2027-01-10",
      handoffTime: "12:00",
      previous: { year: 2026, month: 11 },
      next: { year: 2027, month: 1 },
      isCurrentMonth: true,
      today: "2026-12-08",
    },
  ],
  [
    "calendar/year.ejs",
    {
      title: "Ano 2026",
      year: 2026,
      months: Array.from({ length: 12 }, (_, index) => ({
        index,
        label: common.monthLabels[index],
        weeks: [week],
      })),
      weekEmployees: { "2026-12-07": employee },
      legend: [
        { employee, weeks: 10 },
        { employee: secondEmployee, weeks: 8 },
      ],
      handoffTime: "12:00",
      previousYear: 2025,
      nextYear: 2027,
      isCurrentYear: true,
      today: "2026-12-08",
    },
  ],
  [
    "employees/index.ejs",
    {
      title: "Técnicos",
      employees,
      activeCount: 2,
      inactiveCount: 1,
      settings,
      validation: { ok: true, errors: [] },
      sectors: [{ sector: "Equipe A", total: 2 }],
      nextOrder: 4,
    },
  ],
  [
    "employees/form.ejs",
    {
      title: "Novo técnico",
      mode: "create",
      values: {
        name: "",
        shortName: "",
        email: "",
        phone: "",
        sector: "",
        color: "#0f766e",
        notes: "",
        active: true,
        rotationOrder: 4,
      },
      fieldErrors: {},
      formError: null,
      employeeId: undefined,
      action: "/funcionarios",
      colorPalette: ["#0f766e", "#2563eb"],
    },
  ],
  [
    "schedule/index.ejs",
    {
      title: "Escala",
      year: 2026,
      rows: [
        {
          weekStart: "2026-12-07",
          weekEnd: "2026-12-13",
          weekNumber: 50,
          isoYear: 2026,
          assignment,
          employee,
          isCurrentWeek: true,
        },
      ],
      employees,
      settings,
      validation: { ok: true, errors: [] },
      counts: [{ employee, weeks: 4 }],
      manualCount: 0,
      automationCount: 1,
      yearOptions: [2025, 2026, 2027],
      totalWeeks: 53,
      handoffTime: "12:00",
    },
  ],
  [
    "settings/index.ejs",
    {
      title: "Configurações",
      settings,
      employees,
      activeEmployees: [employee, secondEmployee],
      validation: { ok: true, errors: [] },
      values: {
        companyName: "Empresa Exemplo",
        anchorDate: "2026-11-30",
        anchorEmployeeId: employee.id,
        handoffTime: "12:00",
        avoidSameSector: true,
      },
      fieldErrors: {},
      formError: null,
    },
  ],
  ["users/index.ejs", { title: "Usuários", users: [user], currentUserId: user.id }],
  [
    "users/form.ejs",
    {
      title: "Novo usuário",
      mode: "create",
      values: { name: "", email: "", role: "VIEWER", active: true },
      userId: undefined,
      fieldErrors: {},
      formError: null,
      passwordError: null,
      action: "/usuarios",
    },
  ],
  [
    "users/form.ejs",
    {
      title: "Editar usuário",
      mode: "edit",
      values: { name: user.name, email: user.email, role: user.role, active: true },
      userId: user.id,
      fieldErrors: {},
      formError: null,
      passwordError: null,
      action: `/usuarios/${user.id}`,
    },
  ],
  [
    "audit/index.ejs",
    {
      title: "Auditoria",
      logs: [
        {
          id: "log-1",
          userId: user.id,
          userEmail: user.email,
          action: "LOGIN_SUCCESS",
          entity: "User",
          entityId: user.id,
          details: { ok: true },
          ip: "127.0.0.1",
          userAgent: "test",
          createdAt: new Date("2026-12-08T10:00:00.000Z"),
        },
      ],
      total: 1,
      page: 1,
      pageSize: 25,
      totalPages: 1,
      actions: ["LOGIN_SUCCESS"],
      filters: { action: "", search: "", pageSize: 25 },
    },
  ],
  [
    "account/password.ejs",
    {
      title: "Alterar senha",
      fieldErrors: {},
      values: {},
      forced: false,
    },
  ],
  [
    "errors/error.ejs",
    {
      title: "Erro 404",
      status: 404,
      message: "Página não encontrada.",
      code: "NOT_FOUND",
      fieldErrors: {},
      stack: undefined,
      flash: null,
    },
  ],
];

async function renderPage(file, data) {
  return ejs.renderFile(path.join(views, file), { ...common, ...data }, { root: views });
}

function assertReferrerPolicy(html, label) {
  if (!html.includes('name="referrer" content="same-origin"')) {
    throw new Error(`${label}: meta referrer deve ser "same-origin".`);
  }
  if (html.includes("no-referrer")) {
    throw new Error(`${label}: meta referrer não pode ser "no-referrer".`);
  }
}

async function main() {
  for (const [file, data] of pages) {
    const body = await renderPage(file, data);
    console.log("OK", file, `${body.length} bytes`);
  }

  const loginBody = await ejs.renderFile(
    path.join(views, "auth/login.ejs"),
    {
      ...common,
      title: "Entrar",
      error: null,
      fieldErrors: {},
      values: { email: "admin@example.com" },
    },
    { root: views },
  );
  const authLayout = await ejs.renderFile(
    path.join(views, "layouts/auth.ejs"),
    { ...common, title: "Entrar", body: loginBody },
    { root: views },
  );
  assertReferrerPolicy(authLayout, "layouts/auth.ejs");
  console.log("OK layouts/auth.ejs + auth/login.ejs");

  const dashboardBody = await renderPage("dashboard/index.ejs", pages[0][1]);
  const mainLayout = await ejs.renderFile(
    path.join(views, "layout.ejs"),
    { ...common, title: "Visão geral", body: dashboardBody },
    { root: views },
  );
  assertReferrerPolicy(mainLayout, "layout.ejs");
  console.log("OK layout.ejs + dashboard/index.ejs");

  const errorBody = await renderPage("errors/error.ejs", pages.at(-1)[1]);
  await ejs.renderFile(
    path.join(views, "layouts/auth.ejs"),
    { ...common, title: "Erro 404", body: errorBody, currentUser: undefined },
    { root: views },
  );
  console.log("OK layouts/auth.ejs + errors/error.ejs");
}

main().catch((error) => {
  console.error("FALHA na renderização:", error);
  process.exitCode = 1;
});
