import type { Request, Response } from "express";
import { listAuditActions, listAuditLogs } from "../services/audit.service";
import { getPage, parsePageSize } from "./helpers";

export async function index(req: Request, res: Response): Promise<void> {
  const page = getPage(req.query.page);
  const pageSize = parsePageSize(req.query.pageSize, 25);
  const action = typeof req.query.action === "string" ? req.query.action : "";
  const search = typeof req.query.search === "string" ? req.query.search : "";

  const [result, actions] = await Promise.all([
    listAuditLogs({ page, pageSize, action, search }),
    listAuditActions(),
  ]);

  res.render("audit/index", {
    title: "Auditoria",
    ...result,
    actions,
    filters: { action, search, pageSize },
  });
}
