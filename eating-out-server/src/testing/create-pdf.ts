import type { SourcePage } from "../domain/source-page";

const pageHeight = 842;

export const createPdf = (pages: readonly SourcePage[]): Uint8Array => {
  const characters = [
    ...new Set(pages.flatMap(({ cells }) => cells.flatMap(({ text }) => Array.from(text)))),
  ];
  const codes = new Map(characters.map((character, index) => [character, toHex(index + 1)]));
  const firstPageNumber = 6;
  const pageNumbers = pages.map((_, index) => firstPageNumber + index * 2);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageNumbers.map((number) => `${number} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type0 /BaseFont /Test /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 5 0 R >>",
    "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Test /DW 1000 /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> >>",
    toStream(createUnicodeMap(codes)),
    ...pages.flatMap(({ cells }, index) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1200 ${pageHeight}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${firstPageNumber + index * 2 + 1} 0 R >>`,
      toStream(
        cells
          .map(({ text, x, y, height }) => {
            const encoded = Array.from(text, (character) => codes.get(character)).join("");
            return `BT /F1 ${height} Tf 1 0 0 1 ${x} ${pageHeight - y} Tm <${encoded}> Tj ET`;
          })
          .join("\n"),
      ),
    ]),
  ];
  return new TextEncoder().encode(writeFile(objects));
};

const toHex = (code: number): string => code.toString(16).padStart(4, "0");

const toStream = (body: string): string =>
  `<< /Length ${body.length} >>\nstream\n${body}\nendstream`;

const createUnicodeMap = (codes: ReadonlyMap<string, string>): string =>
  [
    "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /Test def",
    "1 begincodespacerange <0000> <ffff> endcodespacerange",
    ...[...codes].map(([character, code]) => {
      const utf16 = Array.from({ length: character.length }, (_, unit) =>
        toHex(character.charCodeAt(unit)),
      );
      return `1 beginbfchar <${code}> <${utf16.join("")}> endbfchar`;
    }),
    "endcmap end end",
  ].join("\n");

const writeFile = (objects: readonly string[]): string => {
  let file = "%PDF-1.7\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  const crossReference = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.join("")}`;
  return `${file}${crossReference}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${file.length}\n%%EOF\n`;
};
