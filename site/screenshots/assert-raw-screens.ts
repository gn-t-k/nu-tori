import path from "node:path";
import { exists } from "./exists.ts";

export const assertRawScreens = async (
  rawDirectory: string,
  names: readonly string[],
): Promise<void> => {
  const missing: string[] = [];
  for (const name of names) {
    if (!(await exists(path.join(rawDirectory, `${name}.png`)))) missing.push(name);
  }
  if (missing.length > 0) {
    throw new Error(
      `生の画面が足りない: ${missing.join(", ")}（${rawDirectory} に <名前>.png で置く）`,
    );
  }
};
