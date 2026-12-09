export const newsTopics = ["All", "Business", "Art", "Tech", "Science"] as const;
export type NewsTopic = (typeof newsTopics)[number];
