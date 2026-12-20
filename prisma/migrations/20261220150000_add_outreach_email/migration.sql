-- CreateTable
CREATE TABLE "OutreachEmail" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "installerId" TEXT NOT NULL,
    "installerSlug" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "citySlug" TEXT NOT NULL,
    "cityName" TEXT NOT NULL,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "templateType" TEXT NOT NULL DEFAULT 'claim',
    "status" TEXT NOT NULL DEFAULT 'queued',
    "scheduledFor" DATETIME NOT NULL,
    "sentAt" DATETIME,
    "errorMessage" TEXT,
    "replied" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "OutreachEmail_installerId_fkey" FOREIGN KEY ("installerId") REFERENCES "Installer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "OutreachEmail_status_scheduledFor_idx" ON "OutreachEmail"("status", "scheduledFor");

-- CreateIndex
CREATE INDEX "OutreachEmail_installerId_idx" ON "OutreachEmail"("installerId");

-- CreateIndex
CREATE INDEX "OutreachEmail_toEmail_idx" ON "OutreachEmail"("toEmail");
