ALTER TABLE "Asset" ADD COLUMN "qrCodeRef" TEXT;
CREATE UNIQUE INDEX "Asset_qrCodeRef_key" ON "Asset"("qrCodeRef");
