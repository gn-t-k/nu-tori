// 料理の量に比例させた材料の量は、推定したままにする（#332 の「料理の量を直す」）
export const quantitySources = ["estimated", "corrected"] as const;

export type QuantitySource = (typeof quantitySources)[number];
