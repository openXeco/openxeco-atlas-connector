CREATE TABLE "oxe_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"operation" varchar NOT NULL,
	"level" varchar NOT NULL,
	"message" varchar(255) NOT NULL,
	"details" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oxe_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"source_user_id" integer NOT NULL,
	"answers" jsonb NOT NULL,
	"company_name" varchar(255) NOT NULL,
	"user_email" varchar(255) NOT NULL,
	"submission_date" timestamp NOT NULL,
	"validation_status" varchar DEFAULT 'invalid',
	"validationIssues" jsonb,
	"import_status" varchar,
	"entity_id" uuid,
	"last_fetchedAt" timestamp DEFAULT now(),
	"importedAt" timestamp,
	"imported_by" uuid
);
--> statement-breakpoint
CREATE INDEX "oxe_log_created_at_idx" ON "oxe_logs" ("created_at");--> statement-breakpoint
CREATE INDEX "oxe_candidate_entity_id_idx" ON "oxe_submissions" ("entity_id");--> statement-breakpoint
CREATE INDEX "oxe_candidate_source_user_id_idx" ON "oxe_submissions" ("source_user_id");--> statement-breakpoint
CREATE INDEX "oxe_candidate_last_fetched_at_idx" ON "oxe_submissions" ("last_fetchedAt");--> statement-breakpoint
CREATE INDEX "oxe_candidate_imported_at_idx" ON "oxe_submissions" ("importedAt");--> statement-breakpoint
ALTER TABLE "oxe_submissions" ADD CONSTRAINT "oxe_submissions_entity_id_entities_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "entities"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "oxe_submissions" ADD CONSTRAINT "oxe_submissions_imported_by_users_id_fkey" FOREIGN KEY ("imported_by") REFERENCES "users"("id") ON DELETE SET NULL;