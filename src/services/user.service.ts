import { Prisma, type User } from "@prisma/client";
import { AppError, NotFoundError } from "../lib/errors";
import { hashPassword } from "../lib/password";
import { prisma } from "../lib/prisma";
import type { UserCreateInput, UserUpdateInput } from "../lib/validation";

export type SafeUser = Omit<User, "passwordHash">;

function toSafeUser(user: User): SafeUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

export async function listUsers(): Promise<SafeUser[]> {
  const users = await prisma.user.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] });
  return users.map(toSafeUser);
}

export async function getUserById(id: string): Promise<SafeUser> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new NotFoundError("Usuário não encontrado.");
  return toSafeUser(user);
}

async function assertNotLastAdmin(
  userId: string,
  nextRole: string,
  nextActive: boolean,
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError("Usuário não encontrado.");
  if (user.role !== "ADMIN" || (nextRole === "ADMIN" && nextActive)) return;

  const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", active: true } });
  if (activeAdmins <= 1) {
    throw new AppError(
      "É necessário manter pelo menos um administrador ativo no sistema.",
      409,
      "LAST_ADMIN",
    );
  }
}

function translateUniqueError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new AppError("Já existe um usuário ou técnico com este e-mail.", 409, "DUPLICATE_EMAIL");
  }
  throw error;
}

export async function createUser(input: UserCreateInput): Promise<SafeUser> {
  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        role: input.role,
        active: input.active,
        passwordHash,
        mustChangePassword: true,
      },
    });
    return toSafeUser(user);
  } catch (error) {
    return translateUniqueError(error);
  }
}

export async function updateUser(id: string, input: UserUpdateInput): Promise<SafeUser> {
  await assertNotLastAdmin(id, input.role, input.active);

  try {
    const user = await prisma.user.update({
      where: { id },
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        role: input.role,
        active: input.active,
      },
    });
    return toSafeUser(user);
  } catch (error) {
    return translateUniqueError(error);
  }
}

export async function setUserActive(id: string, active: boolean): Promise<SafeUser> {
  const current = await prisma.user.findUnique({ where: { id } });
  if (!current) throw new NotFoundError("Usuário não encontrado.");

  await assertNotLastAdmin(id, current.role, active);

  const user = await prisma.user.update({
    where: { id },
    data: { active },
  });

  return toSafeUser(user);
}

export async function resetUserPassword(id: string, password: string): Promise<SafeUser> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new NotFoundError("Usuário não encontrado.");
  if (user.authSource === "AD") {
    throw new AppError(
      "Este usuário é autenticado pelo Active Directory; a senha deve ser alterada na rede corporativa.",
      400,
      "AD_PASSWORD_MANAGED",
    );
  }

  const passwordHash = await hashPassword(password);
  const updated = await prisma.user.update({
    where: { id },
    data: {
      passwordHash,
      mustChangePassword: true,
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });

  return toSafeUser(updated);
}

export async function countActiveAdmins(): Promise<number> {
  return prisma.user.count({ where: { role: "ADMIN", active: true } });
}
