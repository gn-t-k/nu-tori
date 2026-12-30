export const isPdf = (body: Uint8Array): boolean =>
  new TextDecoder("latin1").decode(body.subarray(0, 1024)).includes("%PDF");
