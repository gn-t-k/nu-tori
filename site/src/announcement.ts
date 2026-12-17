import type { Child } from "hono/jsx";

export type Announcement = {
  publishedOn: `${number}-${number}-${number}`;
  title: string;
  whatHappened: Child;
  impact: Child;
  whatYouCanDo: Child;
};
