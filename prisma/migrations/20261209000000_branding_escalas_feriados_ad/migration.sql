-- ---------------------------------------------------------------------------
-- Módulo Plantões: branding, escalas de horário, feriados e Active Directory
-- ---------------------------------------------------------------------------

-- CreateEnum
CREATE TYPE "UserAuthSource" AS ENUM ('LOCAL', 'AD');

-- AlterTable User
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "User"
  ADD COLUMN "authSource" "UserAuthSource" NOT NULL DEFAULT 'LOCAL',
  ADD COLUMN "adUsername" TEXT,
  ADD COLUMN "adDn" TEXT,
  ADD COLUMN "lastAdSyncAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "User_adUsername_key" ON "User"("adUsername");
CREATE INDEX "User_authSource_idx" ON "User"("authSource");

-- CreateTable WorkSchedule
CREATE TABLE "WorkSchedule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "weekdays" JSONB NOT NULL,
    "holidays" JSONB NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkSchedule_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WorkSchedule_name_key" ON "WorkSchedule"("name");
CREATE INDEX "WorkSchedule_isDefault_active_idx" ON "WorkSchedule"("isDefault", "active");

-- CreateTable Holiday
CREATE TABLE "Holiday" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'Nacional',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Holiday_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Holiday_date_key" ON "Holiday"("date");
CREATE INDEX "Holiday_date_idx" ON "Holiday"("date");
CREATE INDEX "Holiday_type_idx" ON "Holiday"("type");

-- CreateTable AdGroupRule
CREATE TABLE "AdGroupRule" (
    "id" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'VIEWER',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdGroupRule_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdGroupRule_groupName_key" ON "AdGroupRule"("groupName");
CREATE INDEX "AdGroupRule_active_priority_idx" ON "AdGroupRule"("active", "priority");

-- AlterTable Settings
ALTER TABLE "Settings"
  ADD COLUMN "logoData" TEXT,
  ADD COLUMN "logoMime" TEXT,
  ADD COLUMN "logoUrl" TEXT,
  ADD COLUMN "primaryColor" TEXT NOT NULL DEFAULT '#0f766e',
  ADD COLUMN "accentColor" TEXT NOT NULL DEFAULT '#14b8a6',
  ADD COLUMN "sidebarColor" TEXT NOT NULL DEFAULT '#0b1f2a',
  ADD COLUMN "themePreset" TEXT NOT NULL DEFAULT 'teal',
  ADD COLUMN "handoffWeekday" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "defaultScheduleId" TEXT,
  ADD COLUMN "adEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "adUrl" TEXT,
  ADD COLUMN "adBaseDn" TEXT,
  ADD COLUMN "adBindDn" TEXT,
  ADD COLUMN "adBindPasswordEnc" TEXT,
  ADD COLUMN "adUserDnTemplate" TEXT,
  ADD COLUMN "adLoginDomain" TEXT,
  ADD COLUMN "adUserFilter" TEXT,
  ADD COLUMN "adDefaultRole" "Role" NOT NULL DEFAULT 'VIEWER';

ALTER TABLE "Settings" ALTER COLUMN "handoffTime" SET DEFAULT '10:00';
UPDATE "Settings" SET "handoffTime" = '10:00' WHERE "handoffTime" = '12:00';

-- Pré-preenche o alvo informado pela operação; a integração continua desativada
-- até a senha de bind ser cadastrada e testada na interface.
UPDATE "Settings"
SET "adUrl" = 'ldap://192.168.254.111:389',
    "adBindDn" = 'lansoft\administrator',
    "adLoginDomain" = 'lansoft.local'
WHERE "id" = 1 AND "adUrl" IS NULL AND "adBindDn" IS NULL;

CREATE UNIQUE INDEX "Settings_defaultScheduleId_key" ON "Settings"("defaultScheduleId");

ALTER TABLE "Settings"
  ADD CONSTRAINT "Settings_defaultScheduleId_fkey"
  FOREIGN KEY ("defaultScheduleId") REFERENCES "WorkSchedule"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
