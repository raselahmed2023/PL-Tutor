CREATE SEQUENCE "public"."student_code_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"student_code" text DEFAULT 
    'PLA-' || to_char(current_timestamp AT TIME ZONE 'UTC', 'YYYY') || '-' ||
    replace(format('%4s', nextval('student_code_seq')), ' ', '0')
   NOT NULL,
	"role" text DEFAULT 'learner' NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"gems_balance" integer DEFAULT 0 NOT NULL,
	"current_streak" integer DEFAULT 0 NOT NULL,
	"longest_streak" integer DEFAULT 0 NOT NULL,
	"last_streak_date" date,
	"welcome_email_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_student_code_unique" UNIQUE("student_code"),
	CONSTRAINT "user_role_check" CHECK ("user"."role" in ('learner', 'admin'))
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_videos" (
	"id" text PRIMARY KEY NOT NULL,
	"module_item_id" text NOT NULL,
	"order_index" integer NOT NULL,
	"title" text NOT NULL,
	"youtube_video_id" text NOT NULL,
	"duration_seconds" integer NOT NULL,
	"youtube_status" text DEFAULT 'active' NOT NULL,
	"fallback_suggestions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "class_videos_youtube_status_check" CHECK ("class_videos"."youtube_status" in ('active', 'broken'))
);
--> statement-breakpoint
CREATE TABLE "course_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"input_mode" text NOT NULL,
	"source_drive_url" text,
	"view_permission_confirmed" boolean DEFAULT false NOT NULL,
	"raw_outline" text,
	"preferred_language" text NOT NULL,
	"enable_dual_track" boolean DEFAULT false NOT NULL,
	"goals" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_requests_category_check" CHECK ("course_requests"."category" in ('Science', 'Business', 'Art')),
	CONSTRAINT "course_requests_input_mode_check" CHECK ("course_requests"."input_mode" in ('drive_link', 'outline', 'auto_research')),
	CONSTRAINT "course_requests_status_check" CHECK ("course_requests"."status" in ('pending', 'generating', 'approved', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "courses" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"slug" text NOT NULL,
	"category" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"language" text NOT NULL,
	"total_hours" integer NOT NULL,
	"has_dual_track" boolean DEFAULT false NOT NULL,
	"max_playback_speed" real DEFAULT 2 NOT NULL,
	"drip_hour_local" integer DEFAULT 21 NOT NULL,
	"enabled_plugins" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"roadmap_metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"created_by_admin_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "courses_code_unique" UNIQUE("code"),
	CONSTRAINT "courses_slug_unique" UNIQUE("slug"),
	CONSTRAINT "courses_category_check" CHECK ("courses"."category" in ('Science', 'Business', 'Art')),
	CONSTRAINT "courses_max_playback_speed_check" CHECK ("courses"."max_playback_speed" in (2.0, 2.5))
);
--> statement-breakpoint
CREATE TABLE "missions" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"order_index" integer NOT NULL,
	"title" text NOT NULL,
	"track_key" text DEFAULT 'shared' NOT NULL,
	"is_bonus_reward" boolean DEFAULT false NOT NULL,
	CONSTRAINT "missions_track_key_check" CHECK ("missions"."track_key" in ('shared', 'industry', 'thesis', 'bonus'))
);
--> statement-breakpoint
CREATE TABLE "module_items" (
	"id" text PRIMARY KEY NOT NULL,
	"module_id" text NOT NULL,
	"order_index" integer NOT NULL,
	"item_type" text NOT NULL,
	"title" text NOT NULL,
	"target_duration_minutes" integer DEFAULT 120 NOT NULL,
	"topic_bullets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"learning_insights" jsonb,
	"instruction_markdown" text,
	"plugin_data" jsonb,
	CONSTRAINT "module_items_item_type_check" CHECK ("module_items"."item_type" in ('class', 'instruction', 'conceptual_session', 'assignment', 'quiz', 'project', 'capstone', 'mock_interview'))
);
--> statement-breakpoint
CREATE TABLE "modules" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"mission_id" text,
	"order_index" integer NOT NULL,
	"title" text NOT NULL,
	"is_career_prep" boolean DEFAULT false NOT NULL,
	"learning_objectives" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "enrollments" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"selected_track" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"soft_cancelled_at" timestamp with time zone,
	CONSTRAINT "enrollments_selected_track_check" CHECK ("enrollments"."selected_track" in ('industry', 'thesis'))
);
--> statement-breakpoint
CREATE TABLE "item_progress" (
	"id" text PRIMARY KEY NOT NULL,
	"enrollment_id" text NOT NULL,
	"module_item_id" text NOT NULL,
	"watched_seconds" integer DEFAULT 0 NOT NULL,
	"is_completed" boolean DEFAULT false NOT NULL,
	"completed_on_time" boolean,
	"early_unlock_hours" integer DEFAULT 0 NOT NULL,
	"plugin_state" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "item_progress_early_unlock_hours_check" CHECK ("item_progress"."early_unlock_hours" in (0, 2, 3))
);
--> statement-breakpoint
CREATE TABLE "lesson_bookmarks" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"module_item_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lesson_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"module_item_id" text NOT NULL,
	"video_timestamp" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "module_progress" (
	"id" text PRIMARY KEY NOT NULL,
	"enrollment_id" text NOT NULL,
	"module_id" text NOT NULL,
	"unlocked_at" timestamp with time zone NOT NULL,
	"quiz_passed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "assignment_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"assignment_id" text NOT NULL,
	"user_id" text NOT NULL,
	"submission_url" text,
	"demo_url" text,
	"submission_content" text,
	"score_out_of_100" integer,
	"ai_feedback" jsonb,
	"admin_status" text DEFAULT 'pending' NOT NULL,
	"reviewed_by_admin_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assignment_submissions_admin_status_check" CHECK ("assignment_submissions"."admin_status" in ('pending', 'approved', 'revision_requested'))
);
--> statement-breakpoint
CREATE TABLE "assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"module_item_id" text NOT NULL,
	"course_id" text NOT NULL,
	"type" text NOT NULL,
	"prompt" text NOT NULL,
	"rubric" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "assignments_module_item_id_unique" UNIQUE("module_item_id"),
	CONSTRAINT "assignments_type_check" CHECK ("assignments"."type" in ('optional_assignment', 'module_project', 'final_capstone'))
);
--> statement-breakpoint
CREATE TABLE "quiz_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"quiz_id" text NOT NULL,
	"questions_snapshot" jsonb NOT NULL,
	"answers" jsonb,
	"score_percent" integer,
	"status" text NOT NULL,
	"cooldown_until" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	CONSTRAINT "quiz_attempts_status_check" CHECK ("quiz_attempts"."status" in ('in_progress', 'passed', 'failed', 'terminated_tab_switch'))
);
--> statement-breakpoint
CREATE TABLE "quizzes" (
	"id" text PRIMARY KEY NOT NULL,
	"module_item_id" text NOT NULL,
	"question_bank" jsonb NOT NULL,
	"pass_threshold" integer DEFAULT 90 NOT NULL,
	CONSTRAINT "quizzes_module_item_id_unique" UNIQUE("module_item_id"),
	CONSTRAINT "quizzes_pass_threshold_check" CHECK ("quizzes"."pass_threshold" between 90 and 100)
);
--> statement-breakpoint
CREATE TABLE "gem_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"amount" integer NOT NULL,
	"reason" text NOT NULL,
	"reference_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gem_transactions_reason_check" CHECK ("gem_transactions"."reason" in ('daily_video', 'quiz_pass', 'streak_bonus', 'early_unlock_redeem'))
);
--> statement-breakpoint
CREATE TABLE "blog_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"author_id" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"excerpt" text NOT NULL,
	"content_md" text NOT NULL,
	"category" text NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blog_posts_slug_unique" UNIQUE("slug"),
	CONSTRAINT "blog_posts_category_check" CHECK ("blog_posts"."category" in ('admin_update', 'student_blog'))
);
--> statement-breakpoint
CREATE TABLE "badges" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"badge_type" text NOT NULL,
	"awarded_by_admin_id" text NOT NULL,
	"awarded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "badges_badge_type_check" CHECK ("badges"."badge_type" in ('hands_on_experience'))
);
--> statement-breakpoint
CREATE TABLE "certificates" (
	"id" text PRIMARY KEY NOT NULL,
	"tracking_number" text NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"course_code" text NOT NULL,
	"selected_track" text,
	"total_hours" integer NOT NULL,
	"start_date" date NOT NULL,
	"finished_date" date NOT NULL,
	"quiz_avg_percent" real NOT NULL,
	"on_time_rate_percent" real NOT NULL,
	"sha256_hash" text NOT NULL,
	"open_badge_json" jsonb NOT NULL,
	"capstone_proof_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "certificates_tracking_number_unique" UNIQUE("tracking_number"),
	CONSTRAINT "certificates_sha256_hash_unique" UNIQUE("sha256_hash"),
	CONSTRAINT "certificates_selected_track_check" CHECK ("certificates"."selected_track" in ('industry', 'thesis'))
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_videos" ADD CONSTRAINT "class_videos_module_item_id_module_items_id_fk" FOREIGN KEY ("module_item_id") REFERENCES "public"."module_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_requests" ADD CONSTRAINT "course_requests_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_created_by_admin_id_user_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "module_items" ADD CONSTRAINT "module_items_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modules" ADD CONSTRAINT "modules_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modules" ADD CONSTRAINT "modules_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_progress" ADD CONSTRAINT "item_progress_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_progress" ADD CONSTRAINT "item_progress_module_item_id_module_items_id_fk" FOREIGN KEY ("module_item_id") REFERENCES "public"."module_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_bookmarks" ADD CONSTRAINT "lesson_bookmarks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_bookmarks" ADD CONSTRAINT "lesson_bookmarks_module_item_id_module_items_id_fk" FOREIGN KEY ("module_item_id") REFERENCES "public"."module_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_notes" ADD CONSTRAINT "lesson_notes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_notes" ADD CONSTRAINT "lesson_notes_module_item_id_module_items_id_fk" FOREIGN KEY ("module_item_id") REFERENCES "public"."module_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "module_progress" ADD CONSTRAINT "module_progress_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "module_progress" ADD CONSTRAINT "module_progress_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_assignment_id_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_reviewed_by_admin_id_user_id_fk" FOREIGN KEY ("reviewed_by_admin_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_module_item_id_module_items_id_fk" FOREIGN KEY ("module_item_id") REFERENCES "public"."module_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_quiz_id_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."quizzes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_module_item_id_module_items_id_fk" FOREIGN KEY ("module_item_id") REFERENCES "public"."module_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gem_transactions" ADD CONSTRAINT "gem_transactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_comments" ADD CONSTRAINT "blog_comments_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_comments" ADD CONSTRAINT "blog_comments_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "badges" ADD CONSTRAINT "badges_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "badges" ADD CONSTRAINT "badges_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "badges" ADD CONSTRAINT "badges_awarded_by_admin_id_user_id_fk" FOREIGN KEY ("awarded_by_admin_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "account_provider_account_key" ON "account" USING btree ("provider_id","account_id");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "class_videos_key" ON "class_videos" USING btree ("module_item_id","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "missions_key" ON "missions" USING btree ("course_id","track_key","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "module_items_key" ON "module_items" USING btree ("module_id","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "modules_key" ON "modules" USING btree ("course_id","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "enrollments_key" ON "enrollments" USING btree ("user_id","course_id") WHERE "enrollments"."soft_cancelled_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "item_progress_key" ON "item_progress" USING btree ("enrollment_id","module_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_bookmarks_key" ON "lesson_bookmarks" USING btree ("user_id","module_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "module_progress_key" ON "module_progress" USING btree ("enrollment_id","module_id");--> statement-breakpoint
CREATE UNIQUE INDEX "gem_transactions_key" ON "gem_transactions" USING btree ("user_id","reason","reference_id");--> statement-breakpoint
CREATE UNIQUE INDEX "badges_key" ON "badges" USING btree ("user_id","course_id","badge_type");