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
  handoffTime: "10:00",
  handoffWeekday: 1,
  avoidSameSector: true,
  publicCalendarEnabled: false,
  publicCalendarToken: "public-token-example",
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
  authSource: "LOCAL",
  adUsername: null,
  adDn: null,
  lastAdSyncAt: null,
  failedLoginCount: 0,
  lockedUntil: null,
  lastLoginAt: new Date("2026-12-08T10:00:00.000Z"),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const week = {
  weekStart: "2026-12-06",
  days: Array.from({ length: 7 }, (_, index) => {
    const dayNumber = 6 + index;
    return {
      isoDate: `2026-12-${String(dayNumber).padStart(2, "0")}`,
      day: dayNumber,
      inMonth: true,
      isToday: index === 2,
      isWeekend: index === 0 || index === 6,
      weekStart: "2026-12-07",
      weekEnd: "2026-12-13",
      employee,
      holiday: index === 2 ? { name: "Feriado de teste", type: "Municipal" } : null,
      hours: index === 0 ? "08:00–12:00" : "10:00–12:00, 14:00–20:00",
    };
  }),
  employee,
};

const holiday = {
  id: "hol-1",
  date: new Date("2026-12-08T00:00:00.000Z"),
  name: "Feriado de teste",
  type: "Municipal",
  notes: null,
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
};

const schedule = {
  id: "sch-1",
  name: "Plantão estendido (real)",
  description: "Seg–sex 10–20; sábado reduzido; domingo/feriado 8–12.",
  weekdays: {
    0: [{ start: "08:00", end: "12:00" }],
    1: [
      { start: "10:00", end: "12:00" },
      { start: "14:00", end: "20:00" },
    ],
    2: [
      { start: "10:00", end: "12:00" },
      { start: "14:00", end: "20:00" },
    ],
    3: [
      { start: "10:00", end: "12:00" },
      { start: "14:00", end: "20:00" },
    ],
    4: [
      { start: "10:00", end: "12:00" },
      { start: "14:00", end: "20:00" },
    ],
    5: [
      { start: "10:00", end: "12:00" },
      { start: "14:00", end: "20:00" },
    ],
    6: [
      { start: "08:00", end: "12:00" },
      { start: "15:00", end: "17:00" },
    ],
  },
  holidays: [{ start: "08:00", end: "12:00" }],
  isDefault: true,
  active: true,
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
};

const adRule = {
  id: "rule-1",
  groupName: "LADMI_LANSOFT",
  role: "ADMIN",
  priority: 100,
  active: true,
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
};

const branding = {
  companyName: "Empresa Exemplo",
  logoUrl: null,
  primaryColor: "#0f766e",
  accentColor: "#14b8a6",
  sidebarColor: "#0b1f2a",
  themePreset: "teal",
  handoffWeekday: 1,
  handoffTime: "10:00",
  handoffLabel: "Segunda-feira às 10:00",
};

const brandingPalette = {
  brand: "#0f766e",
  brandStrong: "#0b5c56",
  brandSoft: "#e6f5f2",
  brandDark: "#2dd4bf",
  brandSoftDark: "#113a3a",
  accent: "#14b8a6",
  accentSoft: "#e7f7f3",
  sidebar: "#0b1f2a",
  sidebarStrong: "#081820",
  sidebarText: "#e8f1f4",
};

const common = {
  appName: "Plantões",
  companyName: "Empresa Exemplo",
  appVersion: "1.2.4",
  branding,
  brandingPalette,
  brandPresets: [
    {
      id: "teal",
      name: "Verde plantão",
      primary: "#0f766e",
      accent: "#14b8a6",
      sidebar: "#0b1f2a",
    },
    {
      id: "blue",
      name: "Azul corporativo",
      primary: "#1d4ed8",
      accent: "#3b82f6",
      sidebar: "#0f1f3d",
    },
  ],
  weekdayLabels: [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ],
  weekdayShort: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  handoffLabel: (weekday, time) => `Dia ${weekday} às ${time}`,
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
  publicBaseUrl: "https://plantoes.example.com",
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
  weekRangeShort: (start, weekday) => `${start} (${weekday ?? 1})`,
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
      handoffDate: new Date("2026-12-14T13:00:00.000Z"),
      handoffTime: "10:00",
      handoffWeekday: 1,
      handoffLabel: "Segunda-feira às 10:00",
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
      gridStart: "2026-11-29",
      gridEnd: "2027-01-09",
      handoffTime: "10:00",
      handoffWeekday: 1,
      handoffLabel: "Segunda-feira às 10:00",
      scheduleName: schedule.name,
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
      handoffTime: "10:00",
      handoffWeekday: 1,
      handoffLabel: "Segunda-feira às 10:00",
      scheduleName: schedule.name,
      holidayCount: 1,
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
      handoffTime: "10:00",
      handoffWeekday: 1,
      handoffLabel: "Segunda-feira às 10:00",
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
      schedules: [schedule],
      values: {
        companyName: "Empresa Exemplo",
        logoUrl: "",
        primaryColor: "#0f766e",
        accentColor: "#14b8a6",
        sidebarColor: "#0b1f2a",
        themePreset: "teal",
        anchorDate: "2026-11-30",
        anchorEmployeeId: employee.id,
        handoffTime: "10:00",
        handoffWeekday: 1,
        avoidSameSector: true,
        publicCalendarEnabled: false,
      },
      fieldErrors: {},
      formError: null,
      adValues: {
        adEnabled: false,
        adUrl: "ldap://192.168.254.111:389",
        adBaseDn: "DC=lansoft,DC=local",
        adBindDn: "lansoft\\administrator",
        adUserDnTemplate: "",
        adLoginDomain: "lansoft.local",
        adUserFilter: "",
        adDefaultRole: "VIEWER",
        hasBindPassword: true,
      },
      adErrors: {},
      adError: null,
      adRules: [adRule],
      activeTab: "geral",
    },
  ],
  [
    "public/plantoes.ejs",
    {
      layout: "layouts/public",
      title: "Plantões",
      token: "public-token-example",
      year: 2026,
      month: 12,
      weeks: [week],
      summary: [{ employee, weeks: 2, firstWeek: "2026-12-07", lastWeek: "2026-12-14" }],
      previous: { year: 2026, month: 11 },
      next: { year: 2027, month: 1 },
      canGoPreviousMonth: true,
      canGoNextMonth: true,
      isCurrentMonth: true,
      today: "2026-12-08",
      handoffTime: "10:00",
      handoffWeekday: 1,
      handoffLabel: "Segunda-feira às 10:00",
      scheduleName: schedule.name,
      current: assignment,
      upcoming: [assignment],
    },
  ],
  [
    "public/ano.ejs",
    {
      layout: "layouts/public",
      title: "Calendário anual 2026",
      token: "public-token-example",
      year: 2026,
      months: Array.from({ length: 12 }, (_, index) => ({
        index,
        label: common.monthLabels[index],
        weeks: [week],
      })),
      legend: [
        { employee, weeks: 10 },
        { employee: secondEmployee, weeks: 8 },
      ],
      holidayCount: 1,
      handoffTime: "10:00",
      handoffWeekday: 1,
      handoffLabel: "Segunda-feira às 10:00",
      scheduleName: schedule.name,
      previousYear: 2025,
      nextYear: 2027,
      canGoPreviousYear: false,
      canGoNextYear: true,
      isCurrentYear: true,
      currentMonth: 12,
      current: assignment,
      upcoming: [assignment],
      today: "2026-12-08",
    },
  ],
  [
    "modules/plantoes.ejs",
    {
      title: "Plantões",
      activeTab: "modulo",
      current: assignment,
      upcoming: [assignment],
      settings,
      activeEmployees: [employee, secondEmployee],
      holidays: [holiday],
      holidayYear: 2026,
      schedules: [schedule],
      defaultSchedule: schedule,
      scheduleData: { weekdays: schedule.weekdays, holidays: schedule.holidays },
      weekdayKeys: ["0", "1", "2", "3", "4", "5", "6"],
      quickLinks: [
        {
          href: "/calendario",
          title: "Calendário mensal",
          description: "Visão do mês.",
          icon: "calendar",
        },
        {
          href: "/plantoes/feriados",
          title: "Feriados",
          description: "Importe o CSV.",
          icon: "holiday",
        },
      ],
    },
  ],
  [
    "schedules/index.ejs",
    {
      title: "Escalas de horário",
      activeTab: "escalas",
      schedules: [schedule],
      defaultSchedule: schedule,
      presets: [
        {
          id: "real",
          name: "Plantão estendido",
          description: "Modelo real.",
          data: { weekdays: schedule.weekdays, holidays: schedule.holidays },
        },
      ],
      editing: null,
      editingId: "",
      values: {
        name: "",
        description: "",
        isDefault: true,
        active: true,
        weekdays: Object.fromEntries(["0", "1", "2", "3", "4", "5", "6"].map((key) => [key, []])),
        holidays: [],
      },
      weekdayRows: [],
      formError: null,
    },
  ],
  [
    "holidays/index.ejs",
    {
      title: "Feriados",
      activeTab: "feriados",
      year: 2026,
      years: [2025, 2026, 2027],
      holidays: [holiday],
      counts: [{ type: "Municipal", count: 1 }],
      formError: null,
      fieldErrors: {},
      values: { date: "2026-12-08", name: "", type: "Nacional", notes: "" },
    },
  ],
  ["users/index.ejs", { title: "Usuários", users: [user], currentUserId: user.id }],
  [
    "users/form.ejs",
    {
      title: "Novo usuário",
      mode: "create",
      values: {
        name: "",
        email: "",
        role: "VIEWER",
        active: true,
        authSource: "LOCAL",
        adUsername: "",
      },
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
      values: {
        name: user.name,
        email: user.email,
        role: user.role,
        active: true,
        authSource: "LOCAL",
        adUsername: "",
      },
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

  const publicPage = pages.find(([file]) => file === "public/plantoes.ejs");
  if (publicPage) {
    const publicBody = await renderPage(publicPage[0], publicPage[1]);
    const publicLayout = await ejs.renderFile(
      path.join(views, "layouts/public.ejs"),
      { ...common, ...publicPage[1], title: "Plantões", body: publicBody },
      { root: views },
    );
    assertReferrerPolicy(publicLayout, "layouts/public.ejs");
    if (!publicLayout.includes('name="robots" content="noindex, nofollow, noarchive"')) {
      throw new Error("layouts/public.ejs: a página pública deve ter meta robots noindex.");
    }
    console.log("OK layouts/public.ejs + public/plantoes.ejs");
  }

  const publicYear = pages.find(([file]) => file === "public/ano.ejs");
  if (publicYear) {
    const publicYearBody = await renderPage(publicYear[0], publicYear[1]);
    const publicYearLayout = await ejs.renderFile(
      path.join(views, "layouts/public.ejs"),
      { ...common, ...publicYear[1], body: publicYearBody },
      { root: views },
    );
    assertReferrerPolicy(publicYearLayout, "layouts/public.ejs + ano");
    console.log("OK layouts/public.ejs + public/ano.ejs");
  }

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
