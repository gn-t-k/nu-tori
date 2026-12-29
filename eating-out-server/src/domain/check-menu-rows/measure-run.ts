import type { NonEmpty } from "../menu-row";
import type { IndexedLine } from "./index-lines";

export type RunExtent = {
  middle: number;
  pitch: number;
  isBeside: (place: { y: number }) => boolean;
};

export const measureRun = (lines: NonEmpty<IndexedLine>): RunExtent => {
  const top = Math.min(...lines.map(({ y }) => y));
  const bottom = Math.max(...lines.map(({ y }) => y));
  const pitch =
    lines.length > 1 ? (bottom - top) / (lines.length - 1) : lines[0].height * singleLinePitch;
  const margin = pitch * searchedMarginInPitches;
  return {
    middle: (top + bottom) / 2,
    pitch,
    isBeside: ({ y }) => y > top - margin && y < bottom + margin,
  };
};

export const singleLinePitch = 1.6;
export const toleratedOffsetInPitches = 0.4;
const searchedMarginInPitches = 0.9;
