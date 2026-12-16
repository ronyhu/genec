CREATE TABLE "course_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"question" text NOT NULL,
	"tailored" jsonb,
	"selected" jsonb,
	"text" text DEFAULT '' NOT NULL,
	CONSTRAINT "course_answers_course_id_question_unique" UNIQUE("course_id","question")
);
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "course_answers" ADD CONSTRAINT "course_answers_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;