import { ErrorFactory } from "@praha/error-factory";

export class PluginGoalAlreadyReplacedError extends ErrorFactory({
  name: "PluginGoalAlreadyReplacedError",
  message: "同じ要求で決めた目標は、もう別の目標に替わっている",
}) {}
