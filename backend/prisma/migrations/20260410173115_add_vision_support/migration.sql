-- AlterTable
ALTER TABLE "Model" ADD COLUMN     "supportsVision" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Prompt" ADD COLUMN     "imageBase64" TEXT;
