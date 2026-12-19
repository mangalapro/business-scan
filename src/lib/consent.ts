/** Wording the customer agrees to when they request quotes. Change the version whenever the wording changes. */
export const CONSENT_VERSION = "2026-12-19";

export function consentText(businessNames: string[]) {
  const who = businessNames.length === 1 ? businessNames[0]
    : `${businessNames.slice(0, -1).join(", ")} and ${businessNames[businessNames.length - 1]}`;
  return `I agree that ${who} may contact me about this request by phone call, text message or email, using the contact details I entered, ` +
    `including by automated means. Message and data rates may apply. Agreeing is not a condition of any purchase. ` +
    `Business Scan shares my request only with the business${businessNames.length > 1 ? "es" : ""} named here.`;
}
