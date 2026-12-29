import type { IndexedLine } from "./index-lines";
import type { NameColumnLine, WrittenName } from "./read-name-column";

export type LineOwners = ReadonlyMap<IndexedLine, ReadonlySet<WrittenName>>;

export const listOwnersBelowNames = (
  lines: readonly NameColumnLine[],
): { owners: LineOwners; repeatsSize: boolean } | undefined => {
  const owners = new Map<IndexedLine, ReadonlySet<WrittenName>>();
  let owner: WrittenName | undefined;
  let sizes = new Set<string>();
  let repeatsSize = false;
  for (const [index, { line, hasValues, size, name }] of lines.entries()) {
    if (name !== undefined && name.kind !== "note") {
      if (!hasValues && name.kind === "item" && !isNotedValue(lines[index + 1])) return undefined;
      owner = name;
      sizes = new Set();
    }
    if (!hasValues) continue;
    if (owner === undefined) return undefined;
    if (size !== "" && sizes.has(size)) {
      owner = unwrittenName;
      repeatsSize = true;
    }
    sizes.add(size);
    owners.set(line, new Set([owner]));
  }
  return { owners, repeatsSize };
};

export const isNotedValue = (line: NameColumnLine | undefined): boolean =>
  line !== undefined && line.hasValues && line.name?.kind === "note";

const unwrittenName: WrittenName = { kind: "other", label: "", cells: [] };
