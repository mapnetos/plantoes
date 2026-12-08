import { PrismaClient } from "@prisma/client";
import { env } from "../src/config/env";
import { hashPassword } from "../src/lib/password";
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
          handoffTime: "12:00",
          avoidSameSector: true,
        },
      });
      console.log(
        `Configuração criada: âncora ${anchorEmployee.name} em ${anchorDate}; troca aos domingos às 12:00.`,
      );
    } else {
      console.log("Nenhum técnico disponível para criar a configuração inicial.");
    }
  } else {
    console.log("Configuração da escala já existe. Nada alterado.");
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
