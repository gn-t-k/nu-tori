"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const { decodePng, encodePng } = require("./png.js");

describe("PNG を読み書きすること", () => {
  // 行ごとに None・Sub・Up・Average・Paeth のフィルターを1つずつ使う 4×5 の画像。画素は ImageMagick で読んで確かめた
  const EVERY_FILTER = {
    RGB: {
      png: "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAFCAIAAADtz9qMAAAATElEQVR4nAFBAL7/AKVNyhglMLsdbRMs3gHWI3tYtqMRmQGMp1ICQSEZqHAeXuoVlaXAAxX8H4OnTiFNT/Ks5wRcCzD/1UWldldDL3MtVRnk6fPMqwAAAABJRU5ErkJggg==",
      pixels: "a54dca182530bb1d6d132cded6237b2ed91e3f721fcb1971174494d6493c9d5c3460be31201e69fedaa0eee8b9997f5c7c2999fdafe593253cd654af",
    },
    RGBA: {
      png: "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAFCAYAAABirU3bAAAAYElEQVR4nAFVAKr/AE361xQnoK6z/ukjL4ryIR8BnuSRxRMnW/ClMBBpGVhGYAIt5G1kpNrh2fChkrZILzTPA8X2zmI4Z2vbKB8/sjgUZ/UE8Y97VVVvPSsBVl8slMKwFrYkJrO0lUVEAAAAAElFTkSuQmCC",
      pixels: "4dfad727a0aefee9238af2219ee491b10bec563bfc6f9342cbc8fe55e5cd46dc8eb7c2762a5a4d7706f8869002d6bda31be9c8ccc935cd1f616ae153",
    },
  };

  for (const [color, { png, pixels }] of Object.entries(EVERY_FILTER)) {
    describe(`すべてのフィルターを使う ${color} の画像を読むとき`, () => {
      let image;
      before(() => {
        image = decodePng(Buffer.from(png, "base64"));
      });

      it("RGB の画素を返すこと", () => {
        assert.equal(image.pixels.toString("hex"), pixels);
      });
    });
  }

  describe("書いた画像を読み直すとき", () => {
    const image = { width: 2, height: 3, pixels: Buffer.from("000102fffefd10203040506070809001a0b0c0d0", "hex").subarray(0, 18) };
    let reread;
    before(() => {
      reread = decodePng(encodePng(image));
    });

    it("同じ画像に戻ること", () => {
      assert.deepEqual(reread, image);
    });
  });

  describe("PNG でないものを読むとき", () => {
    it("落ちること", () => {
      assert.throws(() => decodePng(Buffer.from("GIF89a です")), /PNG でない/);
    });
  });
});
