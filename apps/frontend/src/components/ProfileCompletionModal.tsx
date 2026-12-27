"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAuth, PROFILE_COMPLETION_CHECK_KEY } from "@/context/AuthContext";
import { getUserProfile, updateUserProfile } from "@/lib/profile-api";
import { checkProfileCompletion, isProfileComplete } from "@/lib/profile-completion";
import {
  AUSTRALIAN_COUNTRY,
  AUSTRALIAN_STATES,
  isValidAustralianPhone,
  isValidAustralianPostcode,
  isValidAustralianState,
} from "@sfp/shared-types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

interface FormErrors {
  name?: string;
  phone?: string;
  street?: string;
  city?: string;
  state?: string;
  zipCode?: string;
}

export function ProfileCompletionModal() {
  const { customerUser, isLoading: isAuthLoading } = useAuth();
  const pathname = usePathname();

  const [isOpen, setIsOpen] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    street: "",
    city: "",
    state: "",
    zipCode: "",
    country: AUSTRALIAN_COUNTRY as string,
  });

  const checkedRef = useRef(false);

  const handleDismiss = useCallback(() => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(PROFILE_COMPLETION_CHECK_KEY);
    }
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;

    // Do not show modal on profile settings page, admin pages, or auth flows
    if (
      !customerUser ||
      customerUser.role !== "USER" ||
      pathname === "/profile" ||
      // Don't interrupt someone designing; it shows on the next page they visit instead.
      pathname === "/editor" ||
      pathname?.startsWith("/admin") ||
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/otp"
    ) {
      setTimeout(() => {
        setIsOpen(false);
      }, 0);
      return;
    }

    if (typeof window === "undefined") return;

    const shouldCheck = sessionStorage.getItem(PROFILE_COMPLETION_CHECK_KEY) === "true";
    if (!shouldCheck || checkedRef.current) return;

    let isMounted = true;
    const inspectProfile = async () => {
      try {
        setIsLoadingProfile(true);
        const profile = await getUserProfile();
        if (!isMounted) return;

        if (isProfileComplete(profile)) {
          // Already 100% complete, never show
          sessionStorage.removeItem(PROFILE_COMPLETION_CHECK_KEY);
          checkedRef.current = true;
          return;
        }

        const rawState = (profile?.shippingAddress?.state || "").trim().toUpperCase();
        setFormData({
          name: profile?.name || customerUser.name || "",
          email: profile?.email || customerUser.email || "",
          phone: profile?.phone || "",
          street: profile?.shippingAddress?.street || "",
          city: profile?.shippingAddress?.city || "",
          state: isValidAustralianState(rawState) ? rawState : "",
          zipCode: profile?.shippingAddress?.zipCode || "",
          country: AUSTRALIAN_COUNTRY,
        });

        setIsOpen(true);
        checkedRef.current = true;
      } catch {
        // Fallback gracefully without breaking browsing
      } finally {
        if (isMounted) setIsLoadingProfile(false);
      }
    };

    void inspectProfile();

    return () => {
      isMounted = false;
    };
  }, [customerUser, isAuthLoading, pathname]);

  const validateField = (field: keyof FormErrors, value: string): string => {
    const trimmed = value.trim();
    switch (field) {
      case "name":
        if (!trimmed) return "Full name is required";
        return "";
      case "phone":
        if (!trimmed) return "Phone number is required";
        if (!isValidAustralianPhone(trimmed)) {
          return "Please enter a valid Australian phone number (e.g. 0412 345 678 or +61412345678)";
        }
        return "";
      case "street":
        if (!trimmed) return "Street address is required";
        return "";
      case "city":
        if (!trimmed) return "Suburb or city is required";
        return "";
      case "state":
        if (!trimmed) return "Please select an Australian state or territory";
        if (!isValidAustralianState(trimmed)) {
          return "Please select a valid Australian state or territory";
        }
        return "";
      case "zipCode":
        if (!trimmed) return "Postcode is required";
        if (!isValidAustralianPostcode(trimmed)) {
          return "Australian postcode must be 4 digits (e.g. 2000)";
        }
        return "";
      default:
        return "";
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    if (name === "country" || name === "email") return;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name in errors && errors[name as keyof FormErrors]) {
      const err = validateField(name as keyof FormErrors, value);
      setErrors((prev) => ({ ...prev, [name]: err || undefined }));
    }
  };

  const handleBlur = (field: keyof FormErrors, value: string) => {
    const err = validateField(field, value);
    setErrors((prev) => ({ ...prev, [field]: err || undefined }));
  };

  const validateAll = (): boolean => {
    const newErrors: FormErrors = {};
    const nameErr = validateField("name", formData.name);
    if (nameErr) newErrors.name = nameErr;
    const phoneErr = validateField("phone", formData.phone);
    if (phoneErr) newErrors.phone = phoneErr;
    const streetErr = validateField("street", formData.street);
    if (streetErr) newErrors.street = streetErr;
    const cityErr = validateField("city", formData.city);
    if (cityErr) newErrors.city = cityErr;
    const stateErr = validateField("state", formData.state);
    if (stateErr) newErrors.state = stateErr;
    const zipErr = validateField("zipCode", formData.zipCode);
    if (zipErr) newErrors.zipCode = zipErr;

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAll()) {
      toast.error("Please enter valid Australian profile and shipping details.");
      return;
    }

    try {
      setIsSaving(true);
      await updateUserProfile({
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        shippingAddress: {
          street: formData.street.trim(),
          city: formData.city.trim(),
          state: formData.state.trim().toUpperCase(),
          zipCode: formData.zipCode.trim(),
          country: AUSTRALIAN_COUNTRY,
        },
      });

      if (typeof window !== "undefined") {
        sessionStorage.removeItem(PROFILE_COMPLETION_CHECK_KEY);
      }
      toast.success("Profile saved successfully!");
      setIsOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update profile details.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const completion = checkProfileCompletion({
    name: formData.name,
    email: formData.email,
    phone: formData.phone,
    shippingAddress: {
      street: formData.street,
      city: formData.city,
      state: formData.state,
      zipCode: formData.zipCode,
      country: AUSTRALIAN_COUNTRY,
    },
  });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto p-6 md:p-8">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl font-bold text-[#1C75BC]">
            Complete Your Profile
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-600">
            Please fill in your personal contact and delivery details. This allows us to deliver your funeral stationery and contact you about print proofs.
          </DialogDescription>
        </DialogHeader>

        {/* Completion Progress Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
            <span>Profile Completion</span>
            <span className="text-[#1C75BC]">{completion.percentage}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1C75BC] transition-all duration-300 rounded-full"
              style={{ width: `${completion.percentage}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 mt-2">
          {/* Personal Information */}
          <section className="space-y-4">
            <h3 className="text-base font-semibold text-gray-900 border-b pb-2">
              Personal Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("name", e.target.value)}
                  placeholder="e.g. MD ADNAN MAHMUD"
                  required
                  className={`w-full px-3.5 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none text-slate-900 ${
                    errors.name ? "border-red-500" : "border-slate-300"
                  }`}
                />
                {errors.name && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errors.name}</span>
                  </p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  disabled
                  readOnly
                  aria-readonly="true"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-gray-100 text-gray-600 outline-none cursor-not-allowed"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Verified login email. To update your email, visit My Profile Settings.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Phone Number (Australia)
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("phone", e.target.value)}
                  placeholder="e.g. +61412345678 or 0412 345 678"
                  required
                  className={`w-full px-3.5 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none text-slate-900 ${
                    errors.phone ? "border-red-500" : "border-slate-300"
                  }`}
                />
                {errors.phone && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errors.phone}</span>
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Australian Shipping Information */}
          <section className="space-y-4">
            <h3 className="text-base font-semibold text-gray-900 border-b pb-2">
              Australian Shipping Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  name="street"
                  value={formData.street}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("street", e.target.value)}
                  placeholder="e.g. 200 George Street"
                  required
                  className={`w-full px-3.5 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none text-slate-900 ${
                    errors.street ? "border-red-500" : "border-slate-300"
                  }`}
                />
                {errors.street && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errors.street}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Suburb / City
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("city", e.target.value)}
                  placeholder="e.g. Sydney"
                  required
                  className={`w-full px-3.5 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none text-slate-900 ${
                    errors.city ? "border-red-500" : "border-slate-300"
                  }`}
                />
                {errors.city && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errors.city}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  State / Territory
                </label>
                <select
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("state", e.target.value)}
                  required
                  className={`w-full px-3.5 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none bg-white text-slate-900 ${
                    errors.state ? "border-red-500" : "border-slate-300"
                  }`}
                >
                  <option value="">Select State / Territory</option>
                  {AUSTRALIAN_STATES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {errors.state && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errors.state}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Postcode
                </label>
                <input
                  type="text"
                  name="zipCode"
                  value={formData.zipCode}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("zipCode", e.target.value)}
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="e.g. 2000"
                  required
                  className={`w-full px-3.5 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none text-slate-900 ${
                    errors.zipCode ? "border-red-500" : "border-slate-300"
                  }`}
                />
                {errors.zipCode && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errors.zipCode}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Country
                </label>
                <select
                  name="country"
                  value={AUSTRALIAN_COUNTRY}
                  disabled
                  aria-readonly="true"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-gray-100 text-gray-700 outline-none cursor-not-allowed"
                >
                  <option value={AUSTRALIAN_COUNTRY}>{AUSTRALIAN_COUNTRY}</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <p className="text-xs text-slate-500 italic">
                  Shipping and profile addresses are only available within Australia.
                </p>
              </div>
            </div>
          </section>

          {/* Action buttons */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={handleDismiss}
              disabled={isSaving}
              className="text-gray-700"
            >
              Remind Me Later
            </Button>
            <Button
              type="submit"
              disabled={isSaving || isLoadingProfile}
              className="bg-[#1C75BC] hover:bg-[#15609c] text-white font-semibold"
            >
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
