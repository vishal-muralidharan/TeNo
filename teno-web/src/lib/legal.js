export const TERMS_VERSION = "2026-09-20";
export const POLICY_UPDATED = "2026-12-23";

export function termsConsentFields() {
  return {
    agreed_to_terms: true,
    termsAcceptedAt: new Date().toISOString(),
    termsVersion: TERMS_VERSION,
  };
}
