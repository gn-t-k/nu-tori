import { ErrorFactory } from "@praha/error-factory";

export class PluginRecordAlreadyDeletedError extends ErrorFactory({
  name: "PluginRecordAlreadyDeletedError",
  message: "同じ要求で作った記録は、もう消してある",
}) {}
