import { Client, type Entry } from "ldapts";
import type { AdGroupRule, Role } from "@prisma/client";
import { env } from "../config/env";
import { AppError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { decryptSecret } from "../lib/secrets";

export interface AdConfig {
  enabled: boolean;
  url: string;
  baseDn: string;
  bindDn: string;
  bindPassword: string;
  userDnTemplate: string;
  loginDomain: string;
  userFilter: string;
  defaultRole: Role;
}

export interface AdImportResult {
  created: number;
  updated: number;
  deactivated: number;
  skipped: number;
  warnings: string[];
}

export interface AdAuthResult {
  role: Role | null;
  displayName: string | null;
  mail: string | null;
  username: string;
  dn: string | null;
  groups: string[];
}

const ROLE_RANK: Record<Role, number> = { VIEWER: 1, EDITOR: 2, ADMIN: 3 };

export function normalizeGroupName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function groupNameFromDn(dn: string): string {
  const match = /^\s*CN=((?:\\.|[^,])+)/i.exec(dn);
  if (!match?.[1]) return dn;
  return match[1].replace(/\\(.)/g, "$1");
}

export function domainFromBaseDn(baseDn: string): string {
  return baseDn
    .split(",")
    .map((part) => part.trim())
    .filter((part) => /^dc=/i.test(part))
    .map((part) => part.slice(3))
    .join(".");
}

export function escapeLdapFilter(value: string): string {
  return value
    .replace(/\\/g, "\\5c")
    .replace(/\*/g, "\\2a")
    .replace(/\(/g, "\\28")
    .replace(/\)/g, "\\29")
    .replace(/\0/g, "\\00");
}

export function resolveRole(
  groups: string[],
  rules: AdGroupRule[],
  fallback: Role = "VIEWER",
): Role {
  const normalizedGroups = new Set(groups.map(normalizeGroupName));
  let chosen: Role = fallback;
  let chosenRank = ROLE_RANK[fallback];
  let chosenPriority = Number.NEGATIVE_INFINITY;

  for (const rule of rules) {
    if (!rule.active) continue;
    if (!normalizedGroups.has(normalizeGroupName(rule.groupName))) continue;
    const rank = ROLE_RANK[rule.role];
    if (rule.priority > chosenPriority || (rule.priority === chosenPriority && rank > chosenRank)) {
      chosen = rule.role;
      chosenRank = rank;
      chosenPriority = rule.priority;
    }
  }

  return chosen;
}

export async function getAdConfig(): Promise<AdConfig> {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });

  return {
    enabled: settings?.adEnabled ?? false,
    url: settings?.adUrl?.trim() || env.AD_URL || "",
    baseDn: settings?.adBaseDn?.trim() || env.AD_BASE_DN || "",
    bindDn: settings?.adBindDn?.trim() || env.AD_BIND_DN || "",
    bindPassword: decryptSecret(settings?.adBindPasswordEnc) || env.AD_BIND_PASSWORD || "",
    userDnTemplate: settings?.adUserDnTemplate?.trim() || env.AD_USER_DN_TEMPLATE || "",
    loginDomain: settings?.adLoginDomain?.trim() || env.AD_LOGIN_DOMAIN || "",
    userFilter:
      settings?.adUserFilter?.trim() ||
      env.AD_USER_FILTER ||
      "(&(objectCategory=person)(objectClass=user))",
    defaultRole: settings?.adDefaultRole ?? "VIEWER",
  };
}

function createClient(config: AdConfig): Client {
  if (!config.url) {
    throw new AppError(
      "Informe a URL do LDAP (ex.: ldap://192.168.254.200:389) em Configurações > Active Directory.",
      422,
      "AD_NOT_CONFIGURED",
    );
  }
  if (!/^ldaps?:\/\//i.test(config.url)) {
    throw new AppError(
      "A URL do LDAP deve começar com ldap:// ou ldaps://.",
      422,
      "AD_INVALID_URL",
    );
  }

  return new Client({
    url: config.url,
    timeout: 10_000,
    connectTimeout: 8_000,
    tlsOptions: config.url.startsWith("ldaps://") ? { rejectUnauthorized: false } : undefined,
  });
}

/**
 * O Active Directory exige integridade no bind (LDAP signing) quando a conexão
 * não é TLS. Em ldap:// fazemos StartTLS antes do bind; em ldaps:// o TLS já
 * está ativo desde o handshake.
 */
async function startTlsIfNeeded(client: Client, config: AdConfig): Promise<void> {
  if (/^ldap:\/\//i.test(config.url)) {
    await client.startTLS({ rejectUnauthorized: false });
  }
}

async function safeUnbind(client: Client): Promise<void> {
  try {
    await client.unbind();
  } catch {
    // A conexão já pode ter sido encerrada; não mascarar o erro original.
  }
}

function firstEntryValue(entry: Entry, key: string): string {
  const value = entry[key];
  if (Array.isArray(value)) return value[0] ? String(value[0]) : "";
  return value === undefined || value === null ? "" : String(value);
}

function entryValues(entry: Entry, key: string): string[] {
  const value = entry[key];
  if (Array.isArray(value)) return value.map(String);
  return value === undefined || value === null || value === "" ? [] : [String(value)];
}

function friendlyAdError(error: unknown, action: string): AppError {
  if (error instanceof AppError) return error;
  const message = error instanceof Error ? error.message : String(error);
  return new AppError(`Falha ao ${action} no Active Directory: ${message}`, 502, "AD_ERROR");
}

export async function testAdConnection(
  configOverride?: AdConfig,
): Promise<{ ok: true; message: string }> {
  const config = configOverride ?? (await getAdConfig());
  if (!config.bindDn || !config.bindPassword) {
    throw new AppError(
      "Informe o usuário e a senha de bind do Active Directory.",
      422,
      "AD_NOT_CONFIGURED",
    );
  }

  const client = createClient(config);
  try {
    await startTlsIfNeeded(client, config);
    await client.bind(config.bindDn, config.bindPassword);
    if (config.baseDn) {
      const result = await client.search(config.baseDn, {
        scope: "sub",
        filter: config.userFilter,
        attributes: ["sAMAccountName"],
        sizeLimit: 1,
      });
      return {
        ok: true,
        message: `Conexão estabelecida com ${config.url}. ${result.searchEntries.length > 0 ? "Usuários encontrados na base." : "Conexão ok, mas nenhum usuário encontrado na base informada."}`,
      };
    }
    return { ok: true, message: `Conexão estabelecida com ${config.url}.` };
  } catch (error) {
    throw friendlyAdError(error, "conectar");
  } finally {
    await safeUnbind(client);
  }
}

export async function importAdUsers(configOverride?: AdConfig): Promise<AdImportResult> {
  const config = configOverride ?? (await getAdConfig());
  if (!config.bindDn || !config.bindPassword) {
    throw new AppError(
      "Informe o usuário e a senha de bind do Active Directory antes de importar.",
      422,
      "AD_NOT_CONFIGURED",
    );
  }
  if (!config.baseDn) {
    throw new AppError(
      "Informe a base DN (ex.: DC=lansoft,DC=local) antes de importar.",
      422,
      "AD_NOT_CONFIGURED",
    );
  }

  const rules = await prisma.adGroupRule.findMany({
    orderBy: [{ priority: "desc" }, { groupName: "asc" }],
  });
  const client = createClient(config);
  const result: AdImportResult = {
    created: 0,
    updated: 0,
    deactivated: 0,
    skipped: 0,
    warnings: [],
  };

  try {
    await startTlsIfNeeded(client, config);
    await client.bind(config.bindDn, config.bindPassword);
    const search = await client.search(config.baseDn, {
      scope: "sub",
      filter: config.userFilter,
      attributes: [
        "displayName",
        "cn",
        "mail",
        "sAMAccountName",
        "userPrincipalName",
        "distinguishedName",
        "memberOf",
        "userAccountControl",
      ],
      sizeLimit: 5000,
    });

    const fallbackDomain = config.loginDomain || domainFromBaseDn(config.baseDn);
    const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", active: true } });

    for (const entry of search.searchEntries) {
      const username = firstEntryValue(entry, "sAMAccountName").trim();
      if (!username) {
        result.skipped += 1;
        result.warnings.push("Usuário sem sAMAccountName ignorado.");
        continue;
      }

      const mail = firstEntryValue(entry, "mail").trim().toLowerCase();
      const email = mail || (fallbackDomain ? `${username.toLowerCase()}@${fallbackDomain}` : "");
      if (!email) {
        result.skipped += 1;
        result.warnings.push(
          `Usuário ${username} sem e-mail e sem domínio configurado; importação ignorada.`,
        );
        continue;
      }

      const existing = await prisma.user.findFirst({
        where: {
          OR: [{ adUsername: { equals: username, mode: "insensitive" } }, { email }],
        },
      });

      const accountControl = Number(firstEntryValue(entry, "userAccountControl") || 0);
      if ((accountControl & 2) === 2) {
        if (existing && existing.authSource === "AD" && existing.active) {
          if (existing.role === "ADMIN" && activeAdmins <= 1) {
            result.skipped += 1;
            result.warnings.push(
              `O último administrador ativo (${username}) está desativado no AD, mas foi mantido para evitar perda de acesso.`,
            );
          } else {
            await prisma.user.update({
              where: { id: existing.id },
              data: { active: false, lastAdSyncAt: new Date() },
            });
            result.deactivated += 1;
          }
        } else {
          result.skipped += 1;
        }
        continue;
      }

      if (existing && existing.authSource === "LOCAL") {
        result.skipped += 1;
        result.warnings.push(
          `Usuário ${username} (${email}) não importado: já existe uma conta local com este e-mail/usuário.`,
        );
        continue;
      }

      const displayName =
        firstEntryValue(entry, "displayName").trim() ||
        firstEntryValue(entry, "cn").trim() ||
        username;
      const dn = entry.dn || firstEntryValue(entry, "distinguishedName");
      const groups = entryValues(entry, "memberOf").map(groupNameFromDn);
      const mappedRole = resolveRole(groups, rules, config.defaultRole);

      let role = mappedRole;
      if (existing?.role === "ADMIN" && role !== "ADMIN" && existing.active && activeAdmins <= 1) {
        role = "ADMIN";
        result.warnings.push(
          `O último administrador ativo (${username}) não foi rebaixado para evitar perda de acesso.`,
        );
      }

      if (existing) {
        await prisma.user.update({
          where: { id: existing.id },
          data: {
            name: displayName,
            email,
            role,
            active: true,
            adUsername: username,
            adDn: dn || null,
            lastAdSyncAt: new Date(),
            mustChangePassword: false,
          },
        });
        result.updated += 1;
      } else {
        try {
          await prisma.user.create({
            data: {
              name: displayName,
              email,
              passwordHash: null,
              authSource: "AD",
              adUsername: username,
              adDn: dn || null,
              lastAdSyncAt: new Date(),
              role,
              active: true,
              mustChangePassword: false,
            },
          });
          result.created += 1;
        } catch (error) {
          result.skipped += 1;
          result.warnings.push(
            `Usuário ${username} não criado (e-mail ou usuário AD duplicado): ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }
    }

    return result;
  } catch (error) {
    throw friendlyAdError(error, "importar usuários");
  } finally {
    await safeUnbind(client);
  }
}

export interface AdUserState {
  found: boolean;
  disabled: boolean;
  dn: string;
  username: string;
  displayName: string;
  mail: string;
  groups: string[];
}

/**
 * Consulta o estado atual de um usuário no AD sem validar a senha dele.
 * Usado para revalidar sessões e refletir grupos/desativação sem novo login.
 */
export async function fetchAdUserState(
  loginOrUsername: string,
  configOverride?: AdConfig,
): Promise<AdUserState> {
  const config = configOverride ?? (await getAdConfig());
  if (!config.bindDn || !config.bindPassword || !config.baseDn) {
    throw new AppError(
      "A integração com o Active Directory não está configurada para revalidar usuários.",
      422,
      "AD_NOT_CONFIGURED",
    );
  }

  const raw = loginOrUsername.trim();
  const username = stripDomain(raw);
  const client = createClient(config);

  try {
    await startTlsIfNeeded(client, config);
    await client.bind(config.bindDn, config.bindPassword);

    const filter = `(&(objectCategory=person)(objectClass=user)(|(sAMAccountName=${escapeLdapFilter(username)})(userPrincipalName=${escapeLdapFilter(raw)})(mail=${escapeLdapFilter(raw)})))`;
    const search = await client.search(config.baseDn, {
      scope: "sub",
      filter,
      attributes: [
        "displayName",
        "cn",
        "mail",
        "sAMAccountName",
        "distinguishedName",
        "memberOf",
        "userAccountControl",
      ],
      sizeLimit: 1,
    });

    const entry = search.searchEntries[0];
    if (!entry) {
      return {
        found: false,
        disabled: false,
        dn: "",
        username,
        displayName: "",
        mail: "",
        groups: [],
      };
    }

    const accountControl = Number(firstEntryValue(entry, "userAccountControl") || 0);
    return {
      found: true,
      disabled: (accountControl & 2) === 2,
      dn: entry.dn || firstEntryValue(entry, "distinguishedName"),
      username: firstEntryValue(entry, "sAMAccountName").trim() || username,
      displayName:
        firstEntryValue(entry, "displayName").trim() ||
        firstEntryValue(entry, "cn").trim() ||
        username,
      mail: firstEntryValue(entry, "mail").trim() || "",
      groups: entryValues(entry, "memberOf").map(groupNameFromDn),
    };
  } catch (error) {
    throw friendlyAdError(error, "consultar usuário");
  } finally {
    await safeUnbind(client);
  }
}

function stripDomain(value: string): string {
  const parts = value.split("\\");
  return parts[parts.length - 1] ?? value;
}

function formatUserDn(template: string, username: string, domain: string): string {
  return template.replace(/\{username\}/gi, username).replace(/\{domain\}/gi, domain);
}

/**
 * Autentica no AD. Com conta de bind configurada, busca o usuário e confere a
 * senha em um bind próprio, retornando os grupos para aplicar as regras de perfil.
 */
export async function authenticateAd(
  login: string,
  password: string,
  configuredUsername?: string | null,
): Promise<AdAuthResult> {
  const config = await getAdConfig();
  if (!config.enabled) {
    throw new AppError(
      "A integração com o Active Directory está desativada. Use a senha local ou solicite ao administrador.",
      403,
      "AD_DISABLED",
    );
  }

  const rawUsername = stripDomain(configuredUsername || login.split("@")[0] || login).trim();
  if (!rawUsername || !password) {
    throw new AppError(
      "Usuário ou senha do Active Directory inválidos.",
      401,
      "INVALID_CREDENTIALS",
    );
  }

  const rules = await prisma.adGroupRule.findMany({
    orderBy: [{ priority: "desc" }, { groupName: "asc" }],
  });

  // Caminho preferencial: bind de serviço + busca + bind do usuário.
  if (config.bindDn && config.bindPassword && config.baseDn) {
    const service = createClient(config);
    try {
      await startTlsIfNeeded(service, config);
      await service.bind(config.bindDn, config.bindPassword);
      const filter = `(&(objectCategory=person)(objectClass=user)(|(sAMAccountName=${escapeLdapFilter(rawUsername)})(userPrincipalName=${escapeLdapFilter(login)})(mail=${escapeLdapFilter(login)})))`;
      const search = await service.search(config.baseDn, {
        scope: "sub",
        filter,
        attributes: [
          "displayName",
          "cn",
          "mail",
          "sAMAccountName",
          "distinguishedName",
          "memberOf",
          "userAccountControl",
        ],
        sizeLimit: 1,
      });

      const entry = search.searchEntries[0];
      if (!entry) {
        throw new AppError(
          "Usuário ou senha do Active Directory inválidos.",
          401,
          "INVALID_CREDENTIALS",
        );
      }

      const accountControl = Number(firstEntryValue(entry, "userAccountControl") || 0);
      if ((accountControl & 2) === 2) {
        throw new AppError(
          "Esta conta do Active Directory está desativada.",
          403,
          "AD_ACCOUNT_DISABLED",
        );
      }

      const userClient = createClient(config);
      try {
        await startTlsIfNeeded(userClient, config);
        await userClient.bind(entry.dn, password);
      } catch {
        throw new AppError(
          "Usuário ou senha do Active Directory inválidos.",
          401,
          "INVALID_CREDENTIALS",
        );
      } finally {
        await safeUnbind(userClient);
      }

      const groups = entryValues(entry, "memberOf").map(groupNameFromDn);
      return {
        role: resolveRole(groups, rules, config.defaultRole),
        displayName:
          firstEntryValue(entry, "displayName").trim() ||
          firstEntryValue(entry, "cn").trim() ||
          rawUsername,
        mail: firstEntryValue(entry, "mail").trim() || null,
        username: firstEntryValue(entry, "sAMAccountName").trim() || rawUsername,
        dn: entry.dn || null,
        groups,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw friendlyAdError(error, "autenticar");
    } finally {
      await safeUnbind(service);
    }
  }

  // Alternativa sem conta de serviço: bind direto pelo template informado.
  if (config.userDnTemplate) {
    const domain = config.loginDomain || domainFromBaseDn(config.baseDn);
    const client = createClient(config);
    try {
      const dn = formatUserDn(config.userDnTemplate, rawUsername, domain);
      await startTlsIfNeeded(client, config);
      await client.bind(dn, password);
      return {
        role: null,
        displayName: null,
        mail: null,
        username: rawUsername,
        dn,
        groups: [],
      };
    } catch {
      throw new AppError(
        "Usuário ou senha do Active Directory inválidos.",
        401,
        "INVALID_CREDENTIALS",
      );
    } finally {
      await safeUnbind(client);
    }
  }

  throw new AppError(
    "Configure a conta de bind ou o template de DN do usuário em Configurações > Active Directory.",
    422,
    "AD_NOT_CONFIGURED",
  );
}

export async function listAdGroupRules(): Promise<AdGroupRule[]> {
  return prisma.adGroupRule.findMany({ orderBy: [{ priority: "desc" }, { groupName: "asc" }] });
}
