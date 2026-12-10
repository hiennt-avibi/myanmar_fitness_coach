/** Project a CMS read model onto the package mutation contract. Never send derived fields. */
export function billingPackageInput<T extends Record<string, unknown>>(row: T) {
  const { id, code, kind, nameEn, nameMy, taglineEn, taglineMy, price, currency,
    durationDays, credits, planMoves, features, autoRenew, recommended, active, sortOrder } = row;
  return { ...(id ? { id } : {}), code, kind, nameEn, nameMy, taglineEn, taglineMy, price,
    currency, durationDays, credits, planMoves, features, autoRenew, recommended, active, sortOrder };
}
