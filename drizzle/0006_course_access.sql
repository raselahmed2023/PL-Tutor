ALTER TABLE "enrollments" ADD COLUMN "full_access_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN "full_access_by" text;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_full_access_by_user_id_fk" FOREIGN KEY ("full_access_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;