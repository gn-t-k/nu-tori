import { z } from "@hono/zod-openapi";
import { weightChangeDirections } from "../../goal/domain/weight-change-direction";

export const weightChangeDirectionSchema = z.enum(weightChangeDirections);
