import { sql } from "drizzle-orm";
import { estimationTables } from "./estimation-tables";

const { estimationCompletions, estimationAbandonments } = estimationTables;

export const estimationEndedAt = sql<number>`coalesce(${estimationCompletions.completedAt}, ${estimationAbandonments.abandonedAt})`;
