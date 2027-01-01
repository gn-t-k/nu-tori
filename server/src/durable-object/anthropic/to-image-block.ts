import type Anthropic from "@anthropic-ai/sdk";

export const toImageBlock = (photo: ArrayBuffer): Anthropic.ImageBlockParam => ({
  type: "image",
  source: {
    type: "base64",
    media_type: "image/jpeg",
    data: Buffer.from(photo).toString("base64"),
  },
});
