-- Página pública de visualização dos plantões (somente leitura).
ALTER TABLE "Settings"
  ADD COLUMN "publicCalendarEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "publicCalendarToken" TEXT;

CREATE UNIQUE INDEX "Settings_publicCalendarToken_key" ON "Settings"("publicCalendarToken");
