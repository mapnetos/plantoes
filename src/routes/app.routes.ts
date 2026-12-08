import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { dashboard } from "../controllers/dashboard.controller";
import { monthCalendar, yearCalendar } from "../controllers/calendar.controller";
import {
  archive,
  create as createEmployee,
  editForm,
  index as employeesIndex,
  move,
  newForm,
  reactivate,
  update as updateEmployee,
} from "../controllers/employee.controller";
import {
  clearAllManual,
  clearOverride,
  index as scheduleIndex,
  override,
  resetYearHandler,
} from "../controllers/schedule.controller";
import { show as showSettings, update as updateSettings } from "../controllers/settings.controller";
import {
  create as createUser,
  editForm as editUserForm,
  index as usersIndex,
  newForm as newUserForm,
  resetPassword,
  toggleActive,
  update as updateUser,
} from "../controllers/user.controller";
import { index as auditIndex } from "../controllers/audit.controller";
import { requireAdmin, requireEditor } from "../middleware/auth";

const router = Router();

router.get("/", (req, res) => {
  res.redirect(req.currentUser ? "/dashboard" : "/login");
});

router.get("/dashboard", asyncHandler(dashboard));

router.get("/calendario", asyncHandler(monthCalendar));
router.get("/calendario/ano", asyncHandler(yearCalendar));

router.get("/plantao", asyncHandler(scheduleIndex));
router.post("/plantao/ano/:year/limpar-ajustes", requireEditor, asyncHandler(clearAllManual));
router.post("/plantao/ano/:year/recalcular", requireAdmin, asyncHandler(resetYearHandler));
router.post("/plantao/:weekStart/ajustar", requireEditor, asyncHandler(override));
router.post("/plantao/:weekStart/restaurar", requireEditor, asyncHandler(clearOverride));

router.get("/funcionarios", asyncHandler(employeesIndex));
router.get("/funcionarios/novo", requireEditor, asyncHandler(newForm));
router.post("/funcionarios", requireEditor, asyncHandler(createEmployee));
router.get("/funcionarios/:id/editar", requireEditor, asyncHandler(editForm));
router.post("/funcionarios/:id/arquivar", requireEditor, asyncHandler(archive));
router.post("/funcionarios/:id/reativar", requireEditor, asyncHandler(reactivate));
router.post("/funcionarios/:id/mover", requireEditor, asyncHandler(move));
router.post("/funcionarios/:id", requireEditor, asyncHandler(updateEmployee));

router.get("/configuracoes", requireAdmin, asyncHandler(showSettings));
router.post("/configuracoes", requireAdmin, asyncHandler(updateSettings));

router.get("/usuarios", requireAdmin, asyncHandler(usersIndex));
router.get("/usuarios/novo", requireAdmin, asyncHandler(newUserForm));
router.post("/usuarios", requireAdmin, asyncHandler(createUser));
router.get("/usuarios/:id/editar", requireAdmin, asyncHandler(editUserForm));
router.post("/usuarios/:id/senha", requireAdmin, asyncHandler(resetPassword));
router.post("/usuarios/:id/status", requireAdmin, asyncHandler(toggleActive));
router.post("/usuarios/:id", requireAdmin, asyncHandler(updateUser));

router.get("/auditoria", requireAdmin, asyncHandler(auditIndex));

export default router;
