ALTER TABLE "oxe_submissions" RENAME COLUMN "imported_by" TO "processed_by";--> statement-breakpoint
ALTER TABLE "oxe_submissions" RENAME COLUMN "importedAt" TO "processed_at";--> statement-breakpoint
ALTER INDEX "oxe_candidate_imported_at_idx" RENAME TO "oxe_candidate_processed_at_idx";--> statement-breakpoint
ALTER TABLE "oxe_submissions" ADD COLUMN "fetched_by" uuid;--> statement-breakpoint
ALTER TABLE "oxe_submissions" ADD COLUMN "rejection_reason" text;--> statement-breakpoint
ALTER TABLE "oxe_submissions" ADD CONSTRAINT "oxe_submissions_fetched_by_users_id_fkey" FOREIGN KEY ("fetched_by") REFERENCES "users"("id") ON DELETE SET NULL;

ALTER TABLE "oxe_submissions" RENAME COLUMN "last_fetchedAt" TO "last_fetched_at";
ALTER TABLE "oxe_submissions" RENAME COLUMN "validationIssues" TO "validation_issues";
