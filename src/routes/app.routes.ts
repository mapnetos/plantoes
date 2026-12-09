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
import {
  createAdGroupRule,
  deleteAdGroupRule,
  importAd,
  regeneratePublicLink,
  show as showSettings,
  testAd,
  update as updateSettings,
  updateAd,
} from "../controllers/settings.controller";
import {
  create as createHoliday,
  importCsv as importHolidays,
  index as holidaysIndex,
  remove as removeHoliday,
} from "../controllers/holiday.controller";
import {
  create as createSchedule,
  index as schedulesIndex,
  markDefault as markScheduleDefault,
  remove as removeSchedule,
  update as updateSchedule,
} from "../controllers/workSchedule.controller";
import { plantoesModule } from "../controllers/module.controller";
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

// Módulo Plantões: calendário, escala, feriados e escalas de horário.
router.get("/plantoes", asyncHandler(plantoesModule));
router.get("/plantoes/feriados", asyncHandler(holidaysIndex));
router.post("/plantoes/feriados/importar", requireAdmin, asyncHandler(importHolidays));
router.post("/plantoes/feriados", requireAdmin, asyncHandler(createHoliday));
router.post("/plantoes/feriados/:id/excluir", requireAdmin, asyncHandler(removeHoliday));
router.get("/plantoes/escalas", asyncHandler(schedulesIndex));
router.post("/plantoes/escalas", requireAdmin, asyncHandler(createSchedule));
router.post("/plantoes/escalas/:id/padrao", requireAdmin, asyncHandler(markScheduleDefault));
router.post("/plantoes/escalas/:id/excluir", requireAdmin, asyncHandler(removeSchedule));
router.post("/plantoes/escalas/:id", requireAdmin, asyncHandler(updateSchedule));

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
router.post("/configuracoes/publico/regerar", requireAdmin, asyncHandler(regeneratePublicLink));
router.post("/configuracoes/ad", requireAdmin, asyncHandler(updateAd));
router.post("/configuracoes/ad/testar", requireAdmin, asyncHandler(testAd));
router.post("/configuracoes/ad/importar", requireAdmin, asyncHandler(importAd));
router.post("/configuracoes/ad/grupos", requireAdmin, asyncHandler(createAdGroupRule));
router.post("/configuracoes/ad/grupos/:id/excluir", requireAdmin, asyncHandler(deleteAdGroupRule));

router.get("/usuarios", requireAdmin, asyncHandler(usersIndex));
router.get("/usuarios/novo", requireAdmin, asyncHandler(newUserForm));
router.post("/usuarios", requireAdmin, asyncHandler(createUser));
router.get("/usuarios/:id/editar", requireAdmin, asyncHandler(editUserForm));
router.post("/usuarios/:id/senha", requireAdmin, asyncHandler(resetPassword));
router.post("/usuarios/:id/status", requireAdmin, asyncHandler(toggleActive));
router.post("/usuarios/:id", requireAdmin, asyncHandler(updateUser));

router.get("/auditoria", requireAdmin, asyncHandler(auditIndex));

export default router;
