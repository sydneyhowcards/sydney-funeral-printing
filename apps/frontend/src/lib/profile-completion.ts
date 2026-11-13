import {
  AUSTRALIAN_COUNTRY,
  isValidAustralianPhone,
  isValidAustralianPostcode,
  isValidAustralianState,
} from "@sfp/shared-types";

export interface ProfileLike {
  name?: string;
  email?: string;
  phone?: string;
  shippingAddress?: {
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
}

export interface ProfileCompletionStatus {
  isComplete: boolean;
  percentage: number;
  missingFields: string[];
}

export function checkProfileCompletion(
  profile: ProfileLike | null | undefined,
): ProfileCompletionStatus {
  if (!profile) {
    return {
      isComplete: false,
      percentage: 0,
      missingFields: [
        "name",
        "phone",
        "street",
        "city",
        "state",
        "zipCode",
      ],
    };
  }

  const name = (profile.name || "").trim();
  const email = (profile.email || "").trim();
  const phone = (profile.phone || "").trim();
  const street = (profile.shippingAddress?.street || "").trim();
  const city = (profile.shippingAddress?.city || "").trim();
  const rawState = (profile.shippingAddress?.state || "").trim().toUpperCase();
  const zipCode = (profile.shippingAddress?.zipCode || "").trim();

  const missing: string[] = [];

  if (!name) missing.push("name");
  if (!email) missing.push("email");
  if (!phone || !isValidAustralianPhone(phone)) missing.push("phone");
  if (!street) missing.push("street");
  if (!city) missing.push("city");
  if (!rawState || !isValidAustralianState(rawState)) missing.push("state");
  if (!zipCode || !isValidAustralianPostcode(zipCode)) missing.push("zipCode");

  const totalTrackedFields = 7;
  const completedCount = totalTrackedFields - missing.length;
  const percentage = Math.round((completedCount / totalTrackedFields) * 100);

  return {
    isComplete: missing.length === 0,
    percentage,
    missingFields: missing,
  };
}

export function isProfileComplete(
  profile: ProfileLike | null | undefined,
): boolean {
  return checkProfileCompletion(profile).isComplete;
}
