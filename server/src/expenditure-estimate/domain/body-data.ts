export type BodyData = {
  sex: "male" | "female";
  heightCentimeters: number;
  ageYears: number;
  activity:
    | { type: "steps"; dailySteps: readonly { calendarDay: string; steps: number }[] }
    | { type: "level"; level: "sedentary" | "standing" | "active" };
};
