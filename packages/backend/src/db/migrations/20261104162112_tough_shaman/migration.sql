DROP INDEX "oxe_candidate_source_user_id_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "oxe_candidate_source_user_id_idx" ON "oxe_submissions" ("source_user_id");