ALTER TABLE "generation_jobs" ADD COLUMN "result" jsonb;--> statement-breakpoint
ALTER TABLE "syllabuses" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;