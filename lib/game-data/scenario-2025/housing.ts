import type { HousingSetup } from '@/lib/types/world';

/**
 * Germany's rented homes at the start, in thousands (L10, T2). Owners: Zensus
 * 2022, table 4000W-2027, as analysed by the Rosa-Luxemburg-Stiftung
 * (February 14, 2025): 23.06 million rented homes; private persons 9.907
 * million, owners' associations 4.735, housing companies 2.603, other firms
 * 0.701; municipalities 2.519, Bund and Länder 0.169; cooperatives 2.082,
 * non-profits 0.343. Bound to an affordable rent: 1,046,031 social homes on
 * December 31, 2024 (the Länder's figures, published May 21, 2025 by the
 * Linke's parliamentary group). Read December 23, 2026. The stock's own trend (about
 * 55,000 homes a year leave their binding, some 27,000 new ones are funded)
 * is part of the housing problem's trend, not of these numbers.
 */
export const HOUSING_2025: HousingSetup = {
  homes: { private: 17947, public: 2688, cooperative: 2424 },
  bound: 1046,
};
