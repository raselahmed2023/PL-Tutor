export interface AdminCourseRequest {
  id: string;
  user_id: string;
  title: string;
  category: string;
  input_mode: string;
  source_drive_url: string | null;
  view_permission_confirmed: boolean;
  raw_outline: string | null;
  preferred_language: string;
  enable_dual_track: boolean;
  goals: string | null;
  status: string;
  created_at: string;
  learner_name: string;
  learner_email: string;
  student_code: string;
}

export interface AdminMission {
  id: string;
  title: string;
  order_index: number;
  track_key: string;
  is_bonus_reward: boolean;
}

export interface AdminCourse {
  id: string;
  code: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  language: string;
  total_hours: number;
  has_dual_track: boolean;
  max_playback_speed: number;
  drip_hour_local: number;
  enabled_plugins: string[];
  roadmap_metadata: unknown;
  is_published: boolean;
  created_at: string;
  modules_count: number;
  missions: AdminMission[];
}

export interface AdminSubmission {
  id: string;
  assignment_id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  item_title: string;
  assignment_type: string;
  prompt: string;
  rubric: unknown;
  learner_id: string;
  learner_name: string;
  learner_email: string;
  student_code: string;
  submission_url: string | null;
  demo_url: string | null;
  submission_content: string | null;
  score_out_of_100: number | null;
  ai_feedback: unknown;
  admin_feedback: string | null;
  admin_status: string;
  reviewed_by_admin_id: string | null;
  created_at: string;
}

export interface AdminDeadLink {
  id: string;
  module_item_id: string;
  order_index: number;
  title: string;
  youtube_video_id: string;
  duration_seconds: number;
  youtube_status: string;
  fallback_suggestions: unknown;
  item_title: string;
  module_title: string;
  course_id: string;
  course_title: string;
  course_slug: string;
}

export interface AdminBlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  tags: string[];
  author: string;
  created_at: string;
}

export interface ReviewResponse {
  submission: {
    id: string;
    admin_status: string;
    score_out_of_100: number | null;
    reviewed_by_admin_id: string | null;
    admin_feedback: string | null;
  };
  badge_awarded: boolean;
  badge_type: string | null;
  certificate_tracking_no: string | null;
  certificate_created: boolean;
}
