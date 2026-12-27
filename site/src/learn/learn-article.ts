import type { FC } from "hono/jsx";

export type LearnArticle = {
  slug: string;
  question: string;
  description: string;
  Lead: FC;
  claims: readonly LearnClaim[];
  introduction?: AppIntroduction;
  closing?: ArticleClosing;
  sources: readonly LearnSource[];
  decidedByNuTori: readonly string[];
};

export type LearnClaim = {
  heading: string;
  Research: FC;
  NuTori?: FC;
};

export type AppIntroduction = {
  heading: string;
  Content: FC;
};

export type ArticleClosing = {
  sourcesSummary: string;
  sourcesPreface: string;
  disclaimer: string;
};

export type LearnSource = {
  claim: string;
  citation: string;
  url: string;
  linkLabel: string;
};
