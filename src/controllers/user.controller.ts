import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { setFlash } from "../lib/flash";
import {
  formatZodErrors,
  passwordResetSchema,
  userCreateSchema,
  userUpdateSchema,
} from "../lib/validation";
import {
  createUser,
  getUserById,
  listUsers,
  resetUserPassword,
  setUserActive,
  updateUser,
} from "../services/user.service";
import { formCheckbox, formString } from "./helpers";

interface UserFormValues {
  name: string;
  email: string;
  role: string;
  active: boolean;
  authSource: string;
  adUsername: string;
}

function valuesFromBody(body: Record<string, unknown>, fallbackRole = "VIEWER"): UserFormValues {
  return {
    name: formString(body, "name"),
    email: formString(body, "email"),
    role: formString(body, "role", fallbackRole),
    active: formCheckbox(body, "active"),
    authSource: formString(body, "authSource", "LOCAL"),
    adUsername: formString(body, "adUsername"),
  };
}

interface RenderUserOptions {
  status?: number;
  mode: "create" | "edit";
  values: UserFormValues;
  userId?: string;
  fieldErrors?: Record<string, string>;
  formError?: string;
  passwordError?: string;
}

function renderUserForm(res: Response, options: RenderUserOptions): void {
  res.status(options.status ?? 200).render("users/form", {
    title: options.mode === "create" ? "Novo usuário" : "Editar usuário",
    mode: options.mode,
    values: options.values,
    userId: options.userId,
    fieldErrors: options.fieldErrors ?? {},
    formError: options.formError ?? null,
    passwordError: options.passwordError ?? null,
    action: options.mode === "create" ? "/usuarios" : `/usuarios/${options.userId ?? ""}`,
  });
}

export async function index(req: Request, res: Response): Promise<void> {
  const users = await listUsers();
  res.render("users/index", {
    title: "Usuários",
    users,
    currentUserId: req.currentUser?.id,
  });
}

export async function newForm(_req: Request, res: Response): Promise<void> {
  renderUserForm(res, {
    mode: "create",
    values: {
      name: "",
      email: "",
      role: "VIEWER",
      active: true,
      authSource: "LOCAL",
      adUsername: "",
    },
  });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = userCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    renderUserForm(res, {
      status: 422,
      mode: "create",
      values: valuesFromBody(req.body),
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const user = await createUser(parsed.data);
    await recordAudit(req, {
      action: "USER_CREATED",
      entity: "User",
      entityId: user.id,
      details: { email: user.email, role: user.role },
    });
    setFlash(req, "success", `Usuário ${user.name} criado com sucesso.`);
    res.redirect("/usuarios");
  } catch (error) {
    if (error instanceof AppError) {
      renderUserForm(res, {
        status: error.statusCode,
        mode: "create",
        values: valuesFromBody(req.body),
        formError: error.message,
      });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      renderUserForm(res, {
        status: 409,
        mode: "create",
        values: valuesFromBody(req.body),
        fieldErrors: { email: "Este e-mail já está em uso." },
      });
      return;
    }
    throw error;
  }
}

export async function editForm(req: Request, res: Response): Promise<void> {
  const user = await getUserById(req.params.id as string);
  renderUserForm(res, {
    mode: "edit",
    userId: user.id,
    values: {
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
      authSource: user.authSource,
      adUsername: user.adUsername ?? "",
    },
  });
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = req.params.id as string;
  const parsed = userUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    renderUserForm(res, {
      status: 422,
      mode: "edit",
      userId,
      values: valuesFromBody(req.body),
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (req.currentUser?.id === userId && (parsed.data.role !== "ADMIN" || !parsed.data.active)) {
    renderUserForm(res, {
      status: 409,
      mode: "edit",
      userId,
      values: valuesFromBody(req.body),
      formError:
        "Você não pode remover seu próprio acesso de administrador nem desativar a própria conta.",
    });
    return;
  }

  try {
    const user = await updateUser(userId, parsed.data);
    await recordAudit(req, {
      action: "USER_UPDATED",
      entity: "User",
      entityId: user.id,
      details: { email: user.email, role: user.role, active: user.active },
    });
    setFlash(req, "success", `Usuário ${user.name} atualizado.`);
    res.redirect("/usuarios");
  } catch (error) {
    if (error instanceof AppError) {
      renderUserForm(res, {
        status: error.statusCode,
        mode: "edit",
        userId,
        values: valuesFromBody(req.body),
        formError: error.message,
      });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      renderUserForm(res, {
        status: 409,
        mode: "edit",
        userId,
        values: valuesFromBody(req.body),
        fieldErrors: { email: "Este e-mail já está em uso." },
      });
      return;
    }
    throw error;
  }
}

export async function toggleActive(req: Request, res: Response): Promise<void> {
  const userId = req.params.id as string;
  const active = req.body.active === "true";

  if (req.currentUser?.id === userId && !active) {
    setFlash(req, "error", "Você não pode desativar a própria conta.");
    res.redirect("/usuarios");
    return;
  }

  try {
    const user = await setUserActive(userId, active);
    await recordAudit(req, {
      action: active ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      entity: "User",
      entityId: user.id,
      details: { email: user.email },
    });
    setFlash(req, "success", `Usuário ${user.name} ${active ? "ativado" : "desativado"}.`);
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
    } else {
      throw error;
    }
  }

  res.redirect("/usuarios");
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const userId = req.params.id as string;
  const user = await getUserById(userId);
  const parsed = passwordResetSchema.safeParse(req.body);

  if (!parsed.success) {
    const errors = formatZodErrors(parsed.error);
    renderUserForm(res, {
      status: 422,
      mode: "edit",
      userId,
      values: {
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
        authSource: user.authSource,
        adUsername: user.adUsername ?? "",
      },
      passwordError: errors.password ?? "Informe uma senha válida.",
    });
    return;
  }

  try {
    await resetUserPassword(userId, parsed.data.password);
    await recordAudit(req, {
      action: "USER_PASSWORD_RESET",
      entity: "User",
      entityId: userId,
      details: { email: user.email },
    });
    setFlash(
      req,
      "warning",
      `Senha de ${user.name} redefinida. O usuário deverá trocá-la no próximo acesso.`,
    );
    res.redirect(`/usuarios/${userId}/editar`);
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
      res.redirect(`/usuarios/${userId}/editar`);
      return;
    }
    throw error;
  }
}
