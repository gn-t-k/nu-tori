import type { OfficialUrl } from "../parse-official-url";

type Rule = { type: "allow" | "disallow"; path: string };
type Group = { agents: string[]; rules: Rule[] };

export const isAllowedByRobots = ({
  robotsText,
  agent,
  url,
}: {
  robotsText: string;
  agent: string;
  url: OfficialUrl;
}): boolean => {
  const { pathname, search } = new URL(url);
  const path = normalizeOctets(pathname + search);
  const [strongest] = findRulesFor(readGroups(robotsText), agent.toLowerCase())
    .filter((rule) => rule.path !== "" && matchesPath(rule.path, path))
    .toSorted((a, b) => b.path.length - a.path.length || a.type.localeCompare(b.type));
  return strongest?.type !== "disallow";
};

const findRulesFor = (groups: readonly Group[], agent: string): Rule[] => {
  const named = groups.filter(({ agents }) => agents.includes(agent));
  const applied = named.length > 0 ? named : groups.filter(({ agents }) => agents.includes("*"));
  return applied.flatMap(({ rules }) => rules);
};

const readGroups = (text: string): Group[] => {
  const groups: Group[] = [];
  for (const line of text.replace(/^\uFEFF/u, "").split(/\r\n|\r|\n/u)) {
    const [written = ""] = line.split("#", 1);
    const [field = "", ...values] = written.split(":");
    const type = field.trim().toLowerCase();
    const value = values.join(":").trim();
    const group = groups.at(-1);
    if (type === "user-agent") {
      const agent = value === "*" ? "*" : (/^[a-z_-]+/iu.exec(value)?.[0].toLowerCase() ?? "");
      if (group === undefined || group.rules.length > 0)
        groups.push({ agents: [agent], rules: [] });
      else group.agents.push(agent);
    } else if (type === "allow" || type === "disallow") {
      group?.rules.push({ type, path: normalizeOctets(value) });
    }
  }
  return groups;
};

const normalizeOctets = (path: string): string =>
  path
    .replaceAll(/[^\u0021-\u007E]/gu, encodeURIComponent)
    .replaceAll(/%[\da-f]{2}/giu, (encoded) => {
      const character = String.fromCodePoint(Number.parseInt(encoded.slice(1), 16));
      return /[\w.~-]/u.test(character) ? character : encoded.toUpperCase();
    });

const matchesPath = (pattern: string, path: string): boolean => {
  const isAnchored = pattern.endsWith("$");
  const [start = "", ...rest] = (isAnchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(start)) return false;
  let position = start.length;
  for (const [index, part] of rest.entries()) {
    const isEnd = isAnchored && index === rest.length - 1;
    const found = isEnd ? path.lastIndexOf(part) : path.indexOf(part, position);
    if (found < position) return false;
    position = found + part.length;
  }
  return !isAnchored || position === path.length;
};
