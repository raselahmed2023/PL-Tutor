export type WorkspaceItemType =
  | "class"
  | "instruction"
  | "conceptual_session"
  | "assignment"
  | "quiz"
  | "project"
  | "capstone"
  | "mock_interview";

export type TrackKey = "shared" | "industry" | "thesis" | "bonus";
export type SelectedTrack = "industry" | "thesis";

export interface LearningInsights {
  whyLearn: string;
  practicalConnection: string;
  applications: string[];
  outcome: string;
}

export interface WorkspaceVideo {
  id: string;
  orderIndex: number;
  title: string;
  youtubeVideoId: string;
  durationSeconds: number;
}

export interface WorkspaceSubmission {
  id: string;
  submissionUrl: string | null;
  demoUrl: string | null;
  submissionContent: string | null;
  score?: number | null;
  feedback?: string | null;
  adminStatus: string;
  createdAt: string;
}

export interface WorkspaceQuizInfo {
  id: string;
  passThreshold: number;
}

export interface WorkspaceAssignmentInfo {
  id: string;
  type: string;
  prompt: string;
  rubric: unknown;
}

export interface WorkspaceItemProgress {
  watchedSeconds: number;
  isCompleted: boolean;
  completedOnTime: boolean | null;
  earlyUnlockHours: number;
  pluginState: unknown;
}

export interface WorkspaceHomeworkLock {
  homeworkItemId: string;
  homeworkTitle: string;
  homeworkLabel: string;
  assignmentId: string | null;
  message: string;
}

export interface WorkspaceItem {
  id: string;
  title: string;
  itemType: WorkspaceItemType;
  orderIndex: number;
  targetDurationMinutes: number;
  topicBullets: string[];
  learningInsights: LearningInsights | null;
  instructionMarkdown: string | null;
  pluginData: unknown;
  videos: WorkspaceVideo[];
  quiz: WorkspaceQuizInfo | null;
  assignment: WorkspaceAssignmentInfo | null;
  submission: WorkspaceSubmission | null;
  progress: WorkspaceItemProgress | null;
  bookmarked: boolean;
  unlocked: boolean;
  unlockAt: string;
  earlyUnlockHours: number;
  lockReason: string | null;
  blockedByHomework: WorkspaceHomeworkLock | null;
  requiresSubmissionToAdvance: boolean;
  homeworkSubmitted: boolean;
}

export interface WorkspaceModule {
  id: string;
  title: string;
  orderIndex: number;
  missionId: string | null;
  missionTitle: string | null;
  trackKey: TrackKey;
  isBonusReward: boolean;
  isCareerPrep: boolean;
  learningObjectives: string[];
  unlocked: boolean;
  unlockAt: string;
  quizPassed: boolean;
  hasQuiz: boolean;
  lockReason: string | null;
  blockedByHomework: WorkspaceHomeworkLock | null;
  items: WorkspaceItem[];
}

export interface WorkspaceMission {
  id: string;
  title: string;
  orderIndex: number;
  trackKey: TrackKey;
  isBonusReward: boolean;
}

export interface WorkspaceCourse {
  id: string;
  slug: string;
  code: string;
  title: string;
  category: string;
  totalHours: number;
  hasDualTrack: boolean;
  maxPlaybackSpeed: number;
  dripHourLocal: number;
  enabledPlugins: string[];
}

export interface WorkspaceData {
  course: WorkspaceCourse;
  enrollment: { id: string; selectedTrack: SelectedTrack | null; startedAt: string };
  needsTrackSelection: boolean;
  gemsBalance: number;
  modules: WorkspaceModule[];
  missions: WorkspaceMission[];
}
