import { desc } from "drizzle-orm";
import { estimationEndedAt } from "../../estimation/durable-object/estimation-ended-at";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";

const { estimations } = estimationTables;

export const newestDishEstimationFirst = [desc(estimationEndedAt), desc(estimations.startedAt)];
