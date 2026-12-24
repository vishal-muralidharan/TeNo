export const TERMS_VERSION = "2026-09-20";
export const POLICY_UPDATED = "2026-12-23";

// Facts only the owner can supply. An empty value shows a visible placeholder.
export const LEGAL_CONTACTS = {
  grievanceOfficerName: "",
  grievanceOfficerDesignation: "",
  grievanceOfficerEmail: "",
  privacyEmail: "",
  supportEmail: "",
  jurisdiction: "",
};

export function termsConsentFields() {
  return {
    agreed_to_terms: true,
    termsAcceptedAt: new Date().toISOString(),
    termsVersion: TERMS_VERSION,
  };
}
