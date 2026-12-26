import type { LearningInsights } from "@/server/workspace";

type Lesson = { itemType: string; title: string; topicBullets: string[] | null; learningInsights: LearningInsights | null };

/** The parts of a class's insights that say more than its title and topic list, which the page already shows. */
export function usefulInsights({ itemType, title, topicBullets, learningInsights: insights }: Lesson) {
  if (!insights || !["class", "conceptual_session"].includes(itemType)) return null;
  const known = [title, ...topicBullets ?? []].filter(Boolean);
  const isNew = (text: string) => !!text?.trim() && !known.some(start => text.startsWith(start));
  const reasons = [insights.whyLearn, insights.practicalConnection].filter(isNew);
  const applications = (insights.applications ?? []).filter(isNew);
  const outcome = insights.outcome?.trim() ? insights.outcome : null;
  return reasons.length || applications.length || outcome ? { reasons, applications, outcome } : null;
}
