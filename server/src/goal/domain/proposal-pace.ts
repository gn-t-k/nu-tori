export const proposalPaces = ["gentle", "standard", "hard"] as const;

export type ProposalPace = (typeof proposalPaces)[number];
