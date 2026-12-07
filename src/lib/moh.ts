/** Categories the Iranian Ministry of Health treats as "medical-related fields". */
export const MOH_CATEGORY_IDS = ["cat-medicine", "cat-dentistry", "cat-pharmacy", "cat-health"] as const;

export const isMohCategory = (categoryId: string | null | undefined) =>
  !!categoryId && (MOH_CATEGORY_IDS as readonly string[]).includes(categoryId);

/** Blog post that explains the circular. */
export const MOH_POST_SLUG = "iran-moh-approved-universities-turkey-2027-2028";
