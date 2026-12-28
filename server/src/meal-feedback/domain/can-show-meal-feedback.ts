import { isAppVersionAtLeast } from "../../domain/is-app-version-at-least";

export const canShowMealFeedback = (appVersion: string): boolean =>
  isAppVersionAtLeast(appVersion, [1, 4, 0]);
