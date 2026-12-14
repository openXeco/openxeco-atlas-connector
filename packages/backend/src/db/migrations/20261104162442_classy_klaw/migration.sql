ALTER TABLE "oxe_submissions" ALTER COLUMN "import_status" SET DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE "oxe_submissions" ALTER COLUMN "import_status" SET NOT NULL;