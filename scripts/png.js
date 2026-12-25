"use strict";

const { crc32, deflateSync, inflateSync } = require("node:zlib");

const SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const CHANNELS = { 2: 3, 6: 4 };
const FILTER_UP = 2;

const decodePng = (bytes) => {
  const chunks = readChunks(bytes);
  const header = chunks.find(({ type }) => type === "IHDR").data;
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const [depth, color, , , interlace] = header.subarray(8);
  const channels = CHANNELS[color];
  if (depth !== 8 || channels === undefined || interlace !== 0) {
    throw new Error(`読めない形の PNG（bit depth ${depth}、color type ${color}、interlace ${interlace}）`);
  }
  const scanlines = inflateSync(Buffer.concat(chunks.filter(({ type }) => type === "IDAT").map(({ data }) => data)));
  const samples = unfilter(scanlines, width * channels, height, channels);
  return { width, height, pixels: channels === 3 ? samples : dropAlpha(samples) };
};

const readChunks = (bytes) => {
  if (!bytes.subarray(0, SIGNATURE.length).equals(SIGNATURE)) throw new Error("PNG でない");
  const chunks = [];
  let at = SIGNATURE.length;
  while (at < bytes.length) {
    const end = at + 8 + bytes.readUInt32BE(at);
    chunks.push({ type: bytes.toString("latin1", at + 4, at + 8), data: bytes.subarray(at + 8, end) });
    at = end + 4;
  }
  return chunks;
};

const unfilter = (scanlines, stride, height, channels) => {
  const samples = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const line = y * (stride + 1);
    const row = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const left = x < channels ? 0 : samples[row + x - channels];
      const up = y === 0 ? 0 : samples[row + x - stride];
      const upLeft = x < channels || y === 0 ? 0 : samples[row + x - stride - channels];
      samples[row + x] = scanlines[line + 1 + x] + predict(scanlines[line], left, up, upLeft);
    }
  }
  return samples;
};

const predict = (filter, left, up, upLeft) => {
  switch (filter) {
    case 0:
      return 0;
    case 1:
      return left;
    case FILTER_UP:
      return up;
    case 3:
      return (left + up) >> 1;
    case 4:
      return paeth(left, up, upLeft);
    default:
      throw new Error(`PNG に無いフィルター ${filter}`);
  }
};

const paeth = (left, up, upLeft) => {
  const toLeft = Math.abs(up - upLeft);
  const toUp = Math.abs(left - upLeft);
  const toUpLeft = Math.abs(left + up - 2 * upLeft);
  if (toLeft <= toUp && toLeft <= toUpLeft) return left;
  return toUp <= toUpLeft ? up : upLeft;
};

const dropAlpha = (samples) => {
  const pixels = Buffer.alloc((samples.length / 4) * 3);
  for (let from = 0, to = 0; from < samples.length; from += 4, to += 3) samples.copy(pixels, to, from, from + 3);
  return pixels;
};

const encodePng = ({ width, height, pixels }) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8);
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(filterUp(pixels, width * 3, height))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

const filterUp = (pixels, stride, height) => {
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const line = y * (stride + 1);
    const row = y * stride;
    scanlines[line] = FILTER_UP;
    for (let x = 0; x < stride; x += 1) {
      scanlines[line + 1 + x] = pixels[row + x] - (y === 0 ? 0 : pixels[row + x - stride]);
    }
  }
  return scanlines;
};

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
};

module.exports = { decodePng, encodePng };
