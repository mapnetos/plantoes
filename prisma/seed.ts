import { Prisma, PrismaClient } from "@prisma/client";
import { env } from "../src/config/env";
import {
  DEFAULT_SCHEDULE_DESCRIPTION,
  DEFAULT_SCHEDULE_NAME,
  REAL_SCHEDULE,
} from "../src/config/schedules";
import { hashPassword } from "../src/lib/password";
import { encryptSecret } from "../src/lib/secrets";
import { isMondayISO, startOfWeekISO, todayISO } from "../src/lib/dates";

const prisma = new PrismaClient();

interface SeedEmployee {
  name: string;
  shortName: string;
  sector: string;
  color: string;
  rotationOrder: number;
}

function shortNameFor(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? name;
  return first.length > 20 ? first.slice(0, 20) : first;
}

function seedEmployees(): SeedEmployee[] {
  const sectorA = process.env.SEED_SECTOR_A?.trim() || "Equipe A";
  const sectorB = process.env.SEED_SECTOR_B?.trim() || "Equipe B";

  const names = [
    process.env.SEED_TECH_1_NAME?.trim() || "François",
    process.env.SEED_TECH_2_NAME?.trim() || "Técnico 2",
    process.env.SEED_TECH_3_NAME?.trim() || "Diniz",
    process.env.SEED_TECH_4_NAME?.trim() || "Rodger",
  ];

  const sectors = [sectorA, sectorB, sectorA, sectorB];
  const colors = ["#0f766e", "#2563eb", "#b45309", "#7c3aed"];

  return names.map((name, index) => ({
    name,
    shortName: shortNameFor(name),
    sector: sectors[index] as string,
    color: colors[index] as string,
    rotationOrder: index + 1,
  }));
}

async function main(): Promise<void> {
  console.log("Iniciando seed do sistema de plantões...");

  const adminEmail = env.ADMIN_EMAIL.toLowerCase();
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existingAdmin) {
    const passwordHash = await hashPassword(env.ADMIN_PASSWORD);
    await prisma.user.create({
      data: {
        name: "Administrador",
        email: adminEmail,
        passwordHash,
        role: "ADMIN",
        active: true,
        mustChangePassword: true,
      },
    });
    console.log(
      `Administrador criado: ${adminEmail} (troca de senha obrigatória no primeiro acesso).`,
    );
  } else {
    console.log(`Administrador já existe: ${adminEmail} (senha preservada).`);
  }

  const employeeCount = await prisma.employee.count();

  if (employeeCount === 0) {
    const employees = seedEmployees();
    for (const employee of employees) {
      await prisma.employee.create({ data: employee });
    }
    console.log(`${employees.length} técnicos criados.`);
    console.log("Renomeie o técnico provisório 'Técnico 2' em Técnicos > Editar, se necessário.");
  } else {
    console.log(`Técnicos já cadastrados (${employeeCount}). Nada alterado.`);
  }

  // Escala de horário padrão (modelo real) e vínculo com a configuração.
  let defaultSchedule = await prisma.workSchedule.findFirst({ where: { isDefault: true } });
  if (!defaultSchedule) {
    const scheduleCount = await prisma.workSchedule.count();
    if (scheduleCount === 0) {
      defaultSchedule = await prisma.workSchedule.create({
        data: {
          name: DEFAULT_SCHEDULE_NAME,
          description: DEFAULT_SCHEDULE_DESCRIPTION,
          weekdays: REAL_SCHEDULE.weekdays as unknown as Prisma.InputJsonValue,
          holidays: REAL_SCHEDULE.holidays as unknown as Prisma.InputJsonValue,
          isDefault: true,
          active: true,
        },
      });
      console.log(`Escala de horário padrão criada: ${DEFAULT_SCHEDULE_NAME}.`);
    } else {
      defaultSchedule = await prisma.workSchedule.findFirst({ orderBy: { createdAt: "asc" } });
      if (defaultSchedule) {
        defaultSchedule = await prisma.workSchedule.update({
          where: { id: defaultSchedule.id },
          data: { isDefault: true, active: true },
        });
        console.log(`Escala ${defaultSchedule.name} marcada como padrão.`);
      }
    }
  }

  // Regras iniciais de mapeamento de grupos do Active Directory.
  const seedRules = [
    { groupName: "LADMI_LANSOFT", role: "ADMIN" as const, priority: 100 },
    { groupName: "n1_sustentacao", role: "VIEWER" as const, priority: 50 },
  ];
  for (const rule of seedRules) {
    const existingRule = await prisma.adGroupRule.findUnique({
      where: { groupName: rule.groupName },
    });
    if (!existingRule) {
      await prisma.adGroupRule.create({ data: rule });
      console.log(`Regra AD criada: ${rule.groupName} → ${rule.role}.`);
    }
  }

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) {
    const anchorEmployee = await prisma.employee.findFirst({
      orderBy: { rotationOrder: "asc" },
    });

    if (anchorEmployee) {
      let anchorDate = env.SEED_ANCHOR_DATE;
      if (!isMondayISO(anchorDate)) {
        anchorDate = startOfWeekISO(anchorDate);
        console.log(`SEED_ANCHOR_DATE não era segunda-feira; ajustado para ${anchorDate}.`);
      }

      await prisma.settings.create({
        data: {
          id: 1,
          companyName: env.COMPANY_NAME,
          anchorDate: new Date(`${anchorDate}T00:00:00.000Z`),
          anchorEmployeeId: anchorEmployee.id,
          handoffTime: "10:00",
          handoffWeekday: 1,
          avoidSameSector: true,
          defaultScheduleId: defaultSchedule?.id ?? null,
          adUrl: env.AD_URL ?? "ldap://192.168.254.200:389",
          adBindDn: env.AD_BIND_DN ?? "lansoft\\administrator",
          adLoginDomain: env.AD_LOGIN_DOMAIN ?? "lansoft.local",
          adBaseDn: env.AD_BASE_DN ?? "DC=lansoft,DC=local",
        },
      });
      console.log(
        `Configuração criada: âncora ${anchorEmployee.name} em ${anchorDate}; troca às segundas às 10:00.`,
      );
    } else {
      console.log("Nenhum técnico disponível para criar a configuração inicial.");
    }
  } else {
    if (!settings.defaultScheduleId && defaultSchedule) {
      await prisma.settings.update({
        where: { id: 1 },
        data: { defaultScheduleId: defaultSchedule.id },
      });
      console.log("Escala padrão vinculada à configuração existente.");
    }

    // Bootstrap opcional do AD por variáveis de ambiente, sem sobrescrever
    // uma configuração já feita pela interface.
    if (!settings.adUrl && env.AD_URL && env.AD_BIND_DN && env.AD_BIND_PASSWORD) {
      await prisma.settings.update({
        where: { id: 1 },
        data: {
          adEnabled: true,
          adUrl: env.AD_URL,
          adBaseDn: env.AD_BASE_DN ?? null,
          adBindDn: env.AD_BIND_DN,
          adBindPasswordEnc: encryptSecret(env.AD_BIND_PASSWORD),
          adUserDnTemplate: env.AD_USER_DN_TEMPLATE ?? null,
          adLoginDomain: env.AD_LOGIN_DOMAIN ?? null,
          adUserFilter: env.AD_USER_FILTER ?? null,
        },
      });
      console.log("Configuração do Active Directory inicializada a partir do ambiente.");
    }

    console.log("Configuração da escala já existe. Dados preservados.");
  }

  console.log(`Pronto. Ambiente: ${env.NODE_ENV}. Hoje: ${todayISO()} (${env.APP_TIMEZONE}).`);
}

main()
  .catch((error) => {
    console.error("Falha no seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
