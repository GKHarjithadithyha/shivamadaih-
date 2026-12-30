import { expect, it } from "vitest";

import { planRows } from "@/components/site/gallery";

const LANDSCAPE = 4 / 3;
const PORTRAIT = 3 / 4;

it("lays out every photograph once and in order", () => {
  const mixed = [PORTRAIT, LANDSCAPE, 1, 2.24, PORTRAIT, LANDSCAPE, LANDSCAPE];
  for (let count = 0; count <= 40; count++) {
    const ratios = Array.from({ length: count }, (_, i) => mixed[i % mixed.length]!);
    const shown = planRows(ratios).flatMap((row) =>
      Array.from({ length: row.count }, (_, i) => row.start + i),
    );
    expect(shown).toEqual(ratios.map((_, i) => i));
  }
});

it("alternates the side of the large photograph between quieter rows", () => {
  expect(planRows(Array(12).fill(LANDSCAPE)).map((row) => [row.lead, row.count])).toEqual([
    ["left", 3],
    [undefined, 3],
    ["right", 3],
    [undefined, 3],
  ]);
});
