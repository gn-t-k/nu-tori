import type { BodyData } from "../../expenditure-estimate/domain/body-data";

export type GoalSetupSituation = {
  timeZone: string;
  preUseEnergyIntakes: readonly { calendarDay: string; kcal: number }[];
  bodyData: BodyData | undefined;
};
