import type { PlanOffer } from './billing';

export type PlanId = 'family' | 'large' | 'extended' | 'tribe';

/** Smallest to largest. */
export const planIds: PlanId[] = ['family', 'large', 'extended', 'tribe'];

/**
 * The plan every tree starts on, free with no time limit. It is never bought: growing past its
 * cap means subscribing to a bigger plan.
 */
export const FREE_PLAN: PlanId = 'family';

export const isFreePlan = (id: PlanId) => id === FREE_PLAN;

/** The plans that can be bought. */
export const paidPlanIds: PlanId[] = planIds.filter((id) => !isFreePlan(id));

export interface PlanLimits {
  maxPersons: number;
  /** Assistant reviewers, not counting the owner. */
  maxReviewers: number;
}

/** Defaults from the product report; real values live in the `plans` table. */
export const defaultPlanLimits: Record<PlanId, PlanLimits> = {
  family: { maxPersons: 50, maxReviewers: 0 },
  large: { maxPersons: 100, maxReviewers: 2 },
  extended: { maxPersons: 500, maxReviewers: 5 },
  tribe: { maxPersons: 5_000, maxReviewers: 20 },
};

/**
 * The launch prices Faisal approved (2026-12-24), in halalas with VAT: 199, 499 and 1,499 SAR a
 * year. Monthly is the annual price over ten. The free plan has none. They are shown on the
 * sample tree and charged on staging; production takes them from the plans table, where the
 * platform admin enters them once payments open.
 */
export const launchPlanPrices: Record<PlanId, { monthly: number | null; annual: number | null }> = {
  family: { monthly: null, annual: null },
  large: { monthly: 2_000, annual: 19_900 },
  extended: { monthly: 5_000, annual: 49_900 },
  tribe: { monthly: 15_000, annual: 149_900 },
};

/** The plans as they ship: the default limits, no prices until launch. */
export const defaultPlanOffers: PlanOffer[] = planIds.map((id) => ({
  id,
  limits: defaultPlanLimits[id],
  prices: { monthly: null, annual: null },
}));
