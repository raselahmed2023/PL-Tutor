CREATE TABLE "youtube_cache" (
	"id" text PRIMARY KEY NOT NULL,
	"payload" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "youtube_usage" (
	"id" text PRIMARY KEY NOT NULL,
	"requests" integer DEFAULT 0 NOT NULL,
	"exhausted" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "video_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"enrollment_id" text NOT NULL,
	"class_video_id" text NOT NULL,
	"youtube_video_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api_rate_limits" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"hits" integer NOT NULL,
	"resets_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "class_videos" ADD COLUMN "metadata" jsonb;--> statement-breakpoint
ALTER TABLE "module_items" ADD COLUMN "sourcing" jsonb;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN "active_item_id" text;--> statement-breakpoint
ALTER TABLE "item_progress" ADD COLUMN "playback" jsonb;--> statement-breakpoint
ALTER TABLE "item_progress" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assignment_submissions" ADD COLUMN "enrollment_id" text;--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD COLUMN "enrollment_id" text;--> statement-breakpoint
ALTER TABLE "certificates" ADD COLUMN "enrollment_id" text;--> statement-breakpoint
ALTER TABLE "video_reports" ADD CONSTRAINT "video_reports_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_reports" ADD CONSTRAINT "video_reports_class_video_id_class_videos_id_fk" FOREIGN KEY ("class_video_id") REFERENCES "public"."class_videos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_rate_limits" ADD CONSTRAINT "api_rate_limits_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "youtube_expiry" ON "youtube_cache" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "video_reports_key" ON "video_reports" USING btree ("class_video_id","youtube_video_id","enrollment_id");--> statement-breakpoint
CREATE INDEX "api_limits_user_idx" ON "api_rate_limits" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_active_item_id_module_items_id_fk" FOREIGN KEY ("active_item_id") REFERENCES "public"."module_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "video_lookup" ON "class_videos" USING btree ("youtube_video_id");--> statement-breakpoint
CREATE INDEX "submissions_enrollment_assignment" ON "assignment_submissions" USING btree ("enrollment_id","assignment_id","created_at");--> statement-breakpoint
CREATE INDEX "quiz_attempts_enrollment_quiz" ON "quiz_attempts" USING btree ("enrollment_id","quiz_id","started_at");--> statement-breakpoint
CREATE INDEX "blog_comments_thread_idx" ON "blog_comments" USING btree ("post_id","created_at","id");--> statement-breakpoint
CREATE INDEX "blog_posts_feed_idx" ON "blog_posts" USING btree ("category","created_at","id");--> statement-breakpoint
CREATE INDEX "blog_posts_author_idx" ON "blog_posts" USING btree ("author_id");--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_enrollment_id_unique" UNIQUE("enrollment_id");--> statement-breakpoint
-- Match historical activity only when its timestamp belongs to exactly one enrollment.
WITH matches AS (
 SELECT a.id, min(e.id) AS enrollment_id
 FROM quiz_attempts a JOIN quizzes q ON q.id=a.quiz_id
 JOIN module_items i ON i.id=q.module_item_id JOIN modules m ON m.id=i.module_id
 JOIN enrollments e ON e.course_id=m.course_id AND e.user_id=a.user_id
 WHERE a.started_at >= e.started_at AND (e.soft_cancelled_at IS NULL OR a.started_at < e.soft_cancelled_at)
 GROUP BY a.id HAVING count(*)=1
)
UPDATE quiz_attempts a SET enrollment_id=m.enrollment_id FROM matches m WHERE a.id=m.id;
--> statement-breakpoint
WITH matches AS (
 SELECT s.id, min(e.id) AS enrollment_id
 FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id
 JOIN enrollments e ON e.course_id=a.course_id AND e.user_id=s.user_id
 WHERE s.created_at >= e.started_at AND (e.soft_cancelled_at IS NULL OR s.created_at < e.soft_cancelled_at)
 GROUP BY s.id HAVING count(*)=1
)
UPDATE assignment_submissions s SET enrollment_id=m.enrollment_id FROM matches m WHERE s.id=m.id;
--> statement-breakpoint
WITH matches AS (
 SELECT c.id, e.id AS enrollment_id, count(*) OVER (PARTITION BY c.id) AS possible_enrollments,
 count(*) OVER (PARTITION BY e.id) AS possible_certificates
 FROM certificates c JOIN enrollments e ON e.course_id=c.course_id AND e.user_id=c.user_id
 WHERE c.issued_at >= e.started_at AND (e.soft_cancelled_at IS NULL OR c.issued_at < e.soft_cancelled_at)
)
UPDATE certificates c SET enrollment_id=m.enrollment_id FROM matches m
WHERE c.id=m.id AND m.possible_enrollments=1 AND m.possible_certificates=1;
--> statement-breakpoint
UPDATE item_progress SET completed_at=updated_at WHERE is_completed;
