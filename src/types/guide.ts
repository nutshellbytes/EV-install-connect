export type GuideCategory =
  | "Installation costs"
  | "Home charging"
  | "Qualifications"
  | "Regulations and grants"
  | "Commercial charging"
  | "Electrical requirements";

export interface GuideSource {
  title: string;
  organization: string;
  url: string;
}

export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface GuideComparisonTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface GuideFaq {
  question: string;
  answer: string;
}

export interface GuideHowToStep {
  name: string;
  text: string;
}

export interface GuideArticle {
  slug: string;
  title: string;
  metaTitle?: string;
  metaDescription?: string;
  excerpt: string;
  category: GuideCategory;
  publishedAt: string;
  updatedAt: string;
  readingTimeMinutes: number;
  authorName: string;
  authorRole: string;
  directAnswer: string;
  keyTakeaways?: string[];
  keywords?: string[];
  sections: GuideSection[];
  comparisonTable?: GuideComparisonTable;
  faqs?: GuideFaq[];
  howToSteps?: GuideHowToStep[];
  sources: GuideSource[];
}
