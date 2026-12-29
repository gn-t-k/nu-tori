import { asc } from "drizzle-orm";
import { estimationEndedAt } from "../../estimation/durable-object/estimation-ended-at";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";

const { estimations } = estimationTables;

export const newestDishEstimationLast = [asc(estimationEndedAt), asc(estimations.startedAt)];
