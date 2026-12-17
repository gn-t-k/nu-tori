import { parseArgs } from "node:util";
import { type EvalSuiteName, evalSuites } from "./eval-suites";

export const parseEvalArguments = (
  args: readonly string[],
  usage: string,
): { suiteName: EvalSuiteName; rest: string[]; repeat: number } => {
  const { positionals, values } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: { repeat: { type: "string", default: "1" } },
  });
  const [suiteName, ...rest] = positionals;
  const repeat = Number(values.repeat);
  if (!isEvalSuiteName(suiteName) || !Number.isInteger(repeat) || repeat < 1) {
    throw new Error(`使い方: ${usage}`);
  }
  return { suiteName, rest, repeat };
};

const isEvalSuiteName = (name: string | undefined): name is EvalSuiteName =>
  name !== undefined && Object.hasOwn(evalSuites, name);
