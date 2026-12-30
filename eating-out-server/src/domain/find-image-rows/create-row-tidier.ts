import { commonSizePattern } from "../common-size-pattern";
import { isBrokenLetter, listBrokenLetters } from "../list-broken-letters";
import type { MenuRow } from "../menu-row";
import { toItemKey } from "../to-item-key";

// AI は PDF の見た目と中の文字の両方を見るので、壊れた字のまま品名を書くことがある。ほかの読みの正しい品名に直す
export const createRowTidier = (written: readonly MenuRow[]): ((row: MenuRow) => MenuRow) => {
  const names = [...new Set(written.map(({ name }) => name))];
  const readableNames = [
    ...new Map(names.filter(isReadable).map((name) => [toItemKey(name), name])).values(),
  ];
  const repairedNames = new Map(
    names
      .filter((name) => !isReadable(name))
      .map((name): [string, string] => {
        const candidates = readableNames.filter((readable) => isSameButBroken(name, readable));
        return [name, candidates.length === 1 ? (candidates[0] ?? name) : name];
      }),
  );
  return (row) => ({
    ...row,
    ...readSizeAndSection(row),
    name: repairedNames.get(row.name) ?? row.name,
  });
};

const isReadable = (text: string): boolean => listBrokenLetters(text).length === 0;

const isSameButBroken = (broken: string, readable: string): boolean => {
  const [letters, readableLetters] = [broken, readable].map((name) => Array.from(toItemKey(name)));
  return (
    letters?.length === readableLetters?.length &&
    letters?.every(
      (letter, index) => isBrokenLetter(letter) || letter === readableLetters?.[index],
    ) === true
  );
};

// 大きさごとに品をまとめた表では、大きさが区分に書かれることがある
const readSizeAndSection = ({ section, size }: MenuRow): Pick<MenuRow, "section" | "size"> => {
  if (section === null || !isReadable(section)) return { section: null, size };
  return wholeSize.test(toItemKey(section))
    ? { section: null, size: size ?? section }
    : { section, size };
};

const wholeSize = new RegExp(`^${commonSizePattern}$`, "u");
