export interface HeatmapEvent {
  item_id: string;
  title: string;
  course_title: string;
  completed_at: string;
  on_time: boolean | null;
}

export interface HeatmapCell {
  date: string;
  completed_on_time: number;
  completed_late: number;
  events: HeatmapEvent[];
}

export interface StreakSummary {
  current_streak: number;
  longest_streak: number;
  gems_balance: number;
  timezone: string;
}

export interface EarlyAccessItem {
  module_item_id: string;
  course_id: string;
  course_slug: string;
  course_title: string;
  title: string;
  unlock_at: string;
  early_unlock_hours: number;
  cycle_date: string;
  can_redeem: boolean;
}

export interface EarlyAccessVault {
  cost: number;
  hours_options: number[];
  items: EarlyAccessItem[];
}

export interface CourseProgressRow {
  course_id: string;
  course_slug: string;
  code: string;
  title: string;
  category: string;
  total_hours: number;
  selected_track: string | null;
  has_dual_track: boolean;
  started_at: string;
  total_items: number;
  completed_items: number;
  percent: number;
  modules_total: number;
  modules_completed: number;
  quizzes_total: number;
  quizzes_passed: number;
  certificate_tracking_no: string | null;
}

export interface ModuleDetailRow {
  module_id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  title: string;
  mission_title: string | null;
  track_key: string;
  is_bonus_reward: boolean;
  is_career_prep: boolean;
  order_index: number;
  unlocked: boolean;
  unlock_at: string;
  lock_reason: string | null;
  quiz_passed: boolean;
  has_quiz: boolean;
  total_items: number;
  completed_items: number;
  percent: number;
  learning_objectives: string[];
}

export interface AssignmentMarkRow {
  id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  item_title: string;
  assignment_type: string;
  prompt: string;
  score_out_of_100: number | null;
  admin_status: string;
  submission_url: string | null;
  demo_url: string | null;
  submission_content: string | null;
  admin_feedback: string | null;
  created_at: string;
}

export interface QuizMarkRow {
  attempt_id: string;
  quiz_id: string;
  course_id: string;
  course_title: string;
  quiz_title: string;
  score_percent: number | null;
  status: string;
  pass_threshold: number;
  started_at: string;
  submitted_at: string | null;
  cooldown_until: string | null;
}

export interface VideoWatchRow {
  item_id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  module_title: string;
  item_title: string;
  item_type: string;
  videos: Array<{
    order_index: number;
    title: string;
    youtube_video_id: string;
    duration_seconds: number;
  }>;
  total_duration_seconds: number;
  watched_seconds: number;
  percent_watched: number;
  is_completed: boolean;
  completed_on_time: boolean | null;
  last_watched_at: string | null;
  unlock_at: string;
}

export interface AnalyticsTabs {
  course_progress: CourseProgressRow[];
  module_details: ModuleDetailRow[];
  assignment_marks: AssignmentMarkRow[];
  quiz_marks: QuizMarkRow[];
  video_watch_history: VideoWatchRow[];
}

export interface AnalyticsDashboardData {
  transactions: Array<{ id: string; reason: string; amount: number; created_at: string }>;
  study_seconds: number;
  weak_topics: Array<{ topic: string; missed: number }>;
  current_streak: number;
  longest_streak: number;
  gems_balance: number;
  quiz_average: number;
  assignment_average: number;
  streak: StreakSummary;
  heatmap: HeatmapCell[];
  early_access: EarlyAccessVault;
  tabs: AnalyticsTabs;
}
