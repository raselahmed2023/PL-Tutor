ALTER TABLE "missions" DROP CONSTRAINT "missions_track_key_check";--> statement-breakpoint
ALTER TABLE "enrollments" DROP CONSTRAINT "enrollments_selected_track_check";--> statement-breakpoint
ALTER TABLE "certificates" DROP CONSTRAINT "certificates_selected_track_check";--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_track_key_check" CHECK ("missions"."track_key" in ('shared', 'industry', 'thesis', 'product_management', 'product_design', 'bonus'));--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_selected_track_check" CHECK ("enrollments"."selected_track" in ('industry', 'thesis', 'product_management', 'product_design'));--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_selected_track_check" CHECK ("certificates"."selected_track" in ('industry', 'thesis', 'product_management', 'product_design'));