"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCartItems, removeCartItem } from "@/lib/cart-api";
import { getUserProfile } from "@/lib/profile-api";
import { createCheckoutSession, verifyStripeSession, cancelStripeSession } from "@/lib/orders-api";
import { useAuth } from "@/context/AuthContext";
import { RequireCustomerAuth } from "@/components/RequireAuth";
import { buildLoginRedirectUrl, getCurrentBrowserUrl } from "@/lib/auth-redirect";
import { Loader2, Check, AlertCircle, Store, Truck } from "lucide-react";
import { AUSTRALIAN_COUNTRY, AUSTRALIAN_STATES, isValidAustralianPhone, isValidAustralianPostcode, isValidAustralianState } from "@sfp/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "react-hot-toast";
import NextImage from "next/image";
import { normalizeUploadUrl } from "@/lib/image-url";
import { PostageNoticeDialog } from "@/components/PostageNoticeDialog";
import { getPostageNotice, DEFAULT_POSTAGE_NOTICE } from "@/lib/postage-notice-api";
import type { PostageNoticeContent } from "@sfp/shared-types";

interface FormErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  deliveryOption?: string;
  street?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
}

export default function CheckoutPage() {
  return (
    <RequireCustomerAuth>
      <CheckoutContent />
    </RequireCustomerAuth>
  );
}

function CheckoutContent() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);

  // Form state
  const [firstName, setFirstName] = useState(user?.name?.split(' ')[0] || "");
  const [lastName, setLastName] = useState(user?.name?.split(' ').slice(1).join(' ') || "");
  const [email, setEmail] = useState(user?.email || "");

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      if (user.email) setEmail((prev) => prev || user.email);
      if (user.name) {
        const [first = "", ...rest] = user.name.split(" ");
        setFirstName((prev) => prev || first);
        setLastName((prev) => prev || rest.join(" "));
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [user]);
  const [phone, setPhone] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [country, setCountry] = useState("Australia");
  const [deliveryOption, setDeliveryOption] = useState<"pickup" | "post" | null>(null);

  const applyDelivery = (option: "pickup" | "post") => {
    setDeliveryOption(option);
    if (errors.deliveryOption) {
      setErrors((prev) => ({ ...prev, deliveryOption: undefined }));
    }
  };

  // "Pick-up or Postage?" notice: choosing Australia Post asks the customer to
  // accept the postage risk first (text and on/off in Admin → Website Content).
  const [postageNotice, setPostageNotice] = useState<PostageNoticeContent>(DEFAULT_POSTAGE_NOTICE);
  const [postageNoticeOpen, setPostageNoticeOpen] = useState(false);
  useEffect(() => {
    let active = true;
    getPostageNotice().then((notice) => { if (active) setPostageNotice(notice); });
    return () => { active = false; };
  }, []);

  const selectDelivery = (option: "pickup" | "post") => {
    if (option === "post" && deliveryOption !== "post" && postageNotice.showAtCheckout) {
      setPostageNoticeOpen(true);
      return;
    }
    applyDelivery(option);
  };

  // Validation errors
  const [errors, setErrors] = useState<FormErrors>({});

  const validateField = (field: keyof FormErrors, value: string, currentCountry = country): string => {
    const trimmed = value ? value.trim() : "";
    switch (field) {
      case "firstName":
        if (!trimmed) return "First name is required";
        return "";
      case "lastName":
        if (!trimmed) return "Last name is required";
        return "";
      case "email":
        if (!trimmed) return "Email address is required";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
          return "Please enter a valid email address";
        }
        return "";
      case "phone": {
        if (!trimmed) return "Phone number is required";
        if (!isValidAustralianPhone(trimmed)) {
          return "Please enter a valid Australian phone number (e.g. 0412 345 678 or (02) 9123 4567)";
        }
        return "";
      }
      case "street":
        if (deliveryOption === "post" && !trimmed) return "Street address is required for postal delivery";
        return "";
      case "city":
        if (deliveryOption === "post" && !trimmed) return "Suburb or city is required for postal delivery";
        return "";
      case "state":
        if (deliveryOption === "post") {
          if (!trimmed) return "Please select a state / territory";
          if (!isValidAustralianState(trimmed)) return "Please select a valid Australian state / territory";
        }
        return "";
      case "zipCode":
        if (deliveryOption === "post") {
          if (!trimmed) return "Postcode is required";
          if (currentCountry === AUSTRALIAN_COUNTRY && !isValidAustralianPostcode(trimmed)) {
            return "Australian postcode must be 4 digits (e.g. 2000)";
          }
        }
        return "";
      case "country":
        if (deliveryOption === "post" && trimmed !== AUSTRALIAN_COUNTRY) return "Shipping is only available within Australia";
        return "";
      default:
        return "";
    }
  };

  const handleFieldChange = (field: keyof FormErrors, value: string, setter: (val: string) => void) => {
    setter(value);
    if (errors[field]) {
      const err = validateField(field, value, field === "country" ? value : country);
      setErrors((prev) => ({
        ...prev,
        [field]: err || undefined,
      }));
    }
  };

  const handleBlur = (field: keyof FormErrors, value: string) => {
    const err = validateField(field, value);
    if (err) {
      setErrors((prev) => ({
        ...prev,
        [field]: err,
      }));
    }
  };

  const validateAll = (): boolean => {
    const newErrors: FormErrors = {};

    if (!deliveryOption) {
      newErrors.deliveryOption = "Please select a delivery method";
    }

    const fnErr = validateField("firstName", firstName);
    if (fnErr) newErrors.firstName = fnErr;

    const lnErr = validateField("lastName", lastName);
    if (lnErr) newErrors.lastName = lnErr;

    const emErr = validateField("email", email);
    if (emErr) newErrors.email = emErr;

    const phErr = validateField("phone", phone);
    if (phErr) newErrors.phone = phErr;

    if (deliveryOption === "post") {
      const stErr = validateField("street", street);
      if (stErr) newErrors.street = stErr;

      const ctErr = validateField("city", city);
      if (ctErr) newErrors.city = ctErr;

      const staErr = validateField("state", state);
      if (staErr) newErrors.state = staErr;

      const zipErr = validateField("zipCode", zipCode);
      if (zipErr) newErrors.zipCode = zipErr;

      const ctyErr = validateField("country", country);
      if (ctyErr) newErrors.country = ctyErr;
    }

    setErrors(newErrors);

    const errorKeys = Object.keys(newErrors) as (keyof FormErrors)[];
    if (errorKeys.length > 0) {
      const firstFieldId = errorKeys[0];
      const element = document.getElementById(firstFieldId);
      if (element) {
        element.focus();
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return false;
    }
    return true;
  };

  const fetchProfileData = async () => {
    try {
      const data = await getUserProfile();
      if (data) {
        if (data.name) {
          const fName = data.name.split(' ')[0] || "";
          const lName = data.name.split(' ').slice(1).join(' ') || "";
          setFirstName(fName);
          setLastName(lName);
          setErrors((prev) => ({ ...prev, firstName: undefined, lastName: undefined }));
        }
        if (data.email) {
          setEmail((prev) => prev || data.email);
          setErrors((prev) => ({ ...prev, email: undefined }));
        }
        if (data.phone) {
          setPhone(data.phone);
          setErrors((prev) => ({ ...prev, phone: undefined }));
        }
        if (data.shippingAddress) {
          const { street, city, state, zipCode, country } = data.shippingAddress;
          if (street) setStreet(street);
          if (city) setCity(city);
          if (state && isValidAustralianState(state)) setState(state.trim().toUpperCase());
          if (zipCode) setZipCode(zipCode);
          setCountry(AUSTRALIAN_COUNTRY);
          setErrors((prev) => ({
            ...prev,
            street: street ? undefined : prev.street,
            city: city ? undefined : prev.city,
            state: state ? undefined : prev.state,
            zipCode: zipCode ? undefined : prev.zipCode,
            country: country ? undefined : prev.country,
          }));
        }
      }
    } catch (e) {
      console.error("Failed to load profile for checkout", e);
    }
  };

  const fetchCart = async () => {
    try {
      setLoading(true);
      const data = await getCartItems();
      if (data && data.length > 0) {
        // Filter items based on selected IDs passed from Cart
        const searchParams = new URLSearchParams(window.location.search);
        const itemIdsStr = searchParams.get("items");
        const isBuyNow = searchParams.get("buyNow") === "true";
        if (itemIdsStr) {
          const selectedItemIds = itemIdsStr.split(",");
          const filtered = data.filter((item: any) => selectedItemIds.includes(item._id));
          if (filtered.length === 0) {
            toast.error("No selected items found to checkout");
            router.push("/cart");
          } else {
            setCartItems(filtered);
          }
        } else if (isBuyNow && data.length > 0) {
          setCartItems([data[data.length - 1]]);
        } else {
          setCartItems(data);
        }
      } else {
        toast.error("Your cart is empty");
        router.push("/cart");
      }
    } catch (e) {
      console.error(e);
      toast.error("Failed to load cart");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Check URL parameters for Stripe success/failure redirect
    const searchParams = new URLSearchParams(window.location.search);
    const isSuccess = searchParams.get("success") === "true";
    const isFailure = searchParams.get("success") === "false";
    const sessionId = searchParams.get("session_id");

    const verifyOrder = async () => {
      if (isSuccess && sessionId) {
        try {
          const result = await verifyStripeSession(sessionId);
          if (result.paymentStatus === 'Paid') {
            setSuccess(true);
            toast.success("Payment succeeded! Order confirmed.");
          } else {
            setVerificationPending(true);
          }
        } catch (error) {
          console.error("Failed to verify session:", error);
          setVerificationPending(true);
          toast.error("Order verification pending. Check your orders shortly.");
        } finally {
          setLoading(false);
        }
      } else if (isSuccess) {
        setVerificationPending(true);
        setLoading(false);
      } else if (isFailure) {
        if (sessionId) {
          try { await cancelStripeSession(sessionId); }
          catch { toast.error("Could not confirm cancellation. Check your orders before retrying."); }
        }
        toast.error("Checkout cancelled. Your designs are still available.");
      }
    };

    if (isAuthLoading) return;
    if (!user) {
      router.replace(buildLoginRedirectUrl(getCurrentBrowserUrl()));
      return;
    }

    if (user) {
      const timer = setTimeout(() => {
        if (!isSuccess) { fetchCart(); fetchProfileData(); }
        if (isSuccess || isFailure) verifyOrder();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [user, isAuthLoading, router]);

  const handleCheckout = async () => {
    if (!deliveryOption) {
      toast.error("Please select a delivery method (Pick-up from Shop or Australia Post).");
      setErrors((prev) => ({
        ...prev,
        deliveryOption: "Please select whether you will pick up your order or require postal delivery",
      }));
      const deliveryEl = document.getElementById("delivery-methods-section");
      if (deliveryEl) {
        deliveryEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    if (!validateAll()) {
      toast.error("Please fill in all required contact and shipping details.");
      return;
    }

    if (cartItems.length === 0) {
      toast.error("No items to checkout. Please add items to your cart.");
      router.push("/cart");
      return;
    }

    setSubmitting(true);
    try {
      const cartItemIds = cartItems.map((item) => item._id);
      const originUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:5000";

      const shippingAddress = deliveryOption === "post"
        ? {
            street: street.trim(),
            city: city.trim(),
            state: state.trim(),
            zipCode: zipCode.trim(),
            country: AUSTRALIAN_COUNTRY,
          }
        : {
            street: street.trim() || "Shop Pick-up",
            city: city.trim() || "Sydney",
            state: state.trim() || "NSW",
            zipCode: zipCode.trim() || "2047",
            country: AUSTRALIAN_COUNTRY,
          };

      const payload = {
        customerName: `${firstName.trim()} ${lastName.trim()}`,
        email: email.trim(),
        phone: phone.trim(),
        deliveryOption,
        shippingAddress,
        cartItemIds,
        originUrl,
      };

      console.log("[Checkout] Sending payload to createCheckoutSession:", payload);

      const sessionUrl = await createCheckoutSession(payload);
      console.log("[Checkout] createCheckoutSession response:", sessionUrl);

      // Redirect user to Stripe payment gateway
      if (sessionUrl) {
        window.location.href = sessionUrl;
      } else {
        throw new Error("Stripe redirect URL not received");
      }
    } catch (error: any) {
      console.error("[Checkout] Error during handleCheckout:", error);
      toast.error(error?.message || "Failed to initiate payment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (isAuthLoading || !user || loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1C75BC]" />
      </div>
    );
  }

  if (verificationPending) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-2xl font-bold">Payment confirmation pending</h1>
          <p>Your payment has not been confirmed. Check your orders before making another payment.</p>
          <Button onClick={() => window.location.reload()}>Check again</Button>
          <Button variant="outline" onClick={() => router.push('/profile')}>View my orders</Button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[#E8F1F8] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Check className="w-10 h-10 text-green-500" />
          </div>
          <h2 className="text-3xl font-black text-slate-800 mb-4">Order Confirmed!</h2>
          <p className="text-slate-600 mb-6">
            Thank you for your purchase. We have received your order and sent a confirmation email to your inbox.
          </p>
          <div className="mb-6 p-4 bg-blue-50/80 rounded-xl border border-blue-100 text-xs text-slate-600">
            Need help or changes? Contact support:
            <a
              href="mailto:support@sydneyfuneralprinting.com.au"
              className="block font-bold text-[#1C75BC] hover:underline text-sm mt-1"
            >
              support@sydneyfuneralprinting.com.au
            </a>
          </div>
          <Button
            onClick={() => router.push("/")}
            className="w-full bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold h-14 rounded-xl text-lg"
          >
            Return to Home
          </Button>
        </div>
      </div>
    );
  }

  const subtotal = cartItems.reduce((acc, item) => acc + (item.price || 0) * item.quantity, 0);
  const shippingFee = deliveryOption === "post" ? 20 : 0;
  const grandTotal = subtotal + shippingFee;

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        <h1 className="text-3xl font-bold text-[#1C75BC] mb-8">Checkout</h1>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Checkout Form */}
          <div className="flex-1 space-y-6">
            {/* Delivery Method Selection */}
            <div id="delivery-methods-section" className={`bg-white p-6 rounded-2xl shadow-sm border transition-all ${errors.deliveryOption ? "border-red-400 ring-2 ring-red-400/20" : "border-gray-100"}`}>
              <h3 className="text-xl font-bold text-gray-800 mb-1">1. Choose Delivery Method <span className="text-red-500">*</span></h3>
              <p className="text-xs text-gray-500 mb-5">Select whether you will pick up your order or require postal delivery.</p>

              {errors.deliveryOption && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl mb-4 flex items-center gap-2 text-xs font-semibold text-red-600">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errors.deliveryOption}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Pick-up Option */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => selectDelivery("pickup")}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") selectDelivery("pickup"); }}
                  className={`p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                    deliveryOption === "pickup"
                      ? "border-[#1C75BC] bg-blue-50/40 shadow-sm ring-2 ring-[#1C75BC]/20"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${deliveryOption === "pickup" ? "bg-[#1C75BC] text-white" : "bg-gray-100 text-gray-600"}`}>
                          <Store className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-bold text-gray-900 text-sm block">Pick-up from Shop</span>
                          <span className="inline-block text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full mt-0.5">FREE</span>
                        </div>
                      </div>
                      <input
                        type="radio"
                        id="delivery-pickup"
                        name="deliveryOption"
                        checked={deliveryOption === "pickup"}
                        onChange={() => selectDelivery("pickup")}
                        className="w-4 h-4 text-[#1C75BC] focus:ring-[#1C75BC] cursor-pointer mt-1"
                      />
                    </div>
                    <div className="space-y-1 text-xs text-gray-600 pt-3 border-t border-gray-100">
                      <p className="font-bold text-gray-800">Sydney Funeral Printing</p>
                      <p>Shop hours: Monday to Friday 9:30am &ndash; 5:00pm</p>
                      <p className="text-gray-500 text-[11px] leading-tight">
                        Park out front between 10am and 3pm (clearway other times, park around corner).
                      </p>
                    </div>
                  </div>
                </div>

                {/* Australia Post Option */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => selectDelivery("post")}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") selectDelivery("post"); }}
                  className={`p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                    deliveryOption === "post"
                      ? "border-[#1C75BC] bg-blue-50/40 shadow-sm ring-2 ring-[#1C75BC]/20"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${deliveryOption === "post" ? "bg-[#1C75BC] text-white" : "bg-gray-100 text-gray-600"}`}>
                          <Truck className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-bold text-gray-900 text-sm block">Australia Post</span>
                          <span className="inline-block text-[10px] font-extrabold text-[#1C75BC] bg-blue-100 px-2 py-0.5 rounded-full mt-0.5">$20.00 Flat Rate</span>
                        </div>
                      </div>
                      <input
                        type="radio"
                        id="delivery-post"
                        name="deliveryOption"
                        checked={deliveryOption === "post"}
                        onChange={() => selectDelivery("post")}
                        className="w-4 h-4 text-[#1C75BC] focus:ring-[#1C75BC] cursor-pointer mt-1"
                      />
                    </div>
                    <div className="space-y-1 text-xs text-gray-600 pt-3 border-t border-gray-100">
                      <p className="font-bold text-gray-800">Sydney Metro Area Delivery</p>
                      <p>Allow 3-5 days for Australia Post delivery. SFP takes no responsibility for lost or delayed packages.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Contact Details & Shipping Address */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h3 className="text-xl font-bold text-gray-800 mb-1">
                2. Contact {deliveryOption === "post" ? "& Shipping Details" : "Information"}
              </h3>
              <p className="text-xs text-gray-500 mb-6">
                {deliveryOption === "post"
                  ? "Enter your delivery address so we can mail your order via Australia Post."
                  : deliveryOption === "pickup"
                  ? "We need your contact information to notify you as soon as your job is ready to pick up."
                  : "Enter your contact details and select a delivery method above."}
              </p>

              {deliveryOption === "pickup" && (
                <div className="p-4 bg-emerald-50/70 border border-emerald-100 rounded-xl mb-6 flex items-start gap-3">
                  <Store className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-900 leading-relaxed">
                    <span className="font-bold">Pick-up Selected:</span> No delivery address required. We will send an SMS and email notification when your printed job is ready for pick-up at our shop (Monday &ndash; Friday 9:30am to 5:00pm).
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* First Name */}
                <div className="space-y-1.5">
                  <label htmlFor="firstName" className="text-sm font-bold text-gray-700">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="firstName"
                    value={firstName}
                    onChange={(e) => handleFieldChange("firstName", e.target.value, setFirstName)}
                    onBlur={(e) => handleBlur("firstName", e.target.value)}
                    placeholder="First Name"
                    aria-invalid={Boolean(errors.firstName)}
                    className={errors.firstName ? "!border-red-500 focus-visible:!ring-red-400/30" : ""}
                  />
                  {errors.firstName && (
                    <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{errors.firstName}</span>
                    </p>
                  )}
                </div>

                {/* Last Name */}
                <div className="space-y-1.5">
                  <label htmlFor="lastName" className="text-sm font-bold text-gray-700">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(e) => handleFieldChange("lastName", e.target.value, setLastName)}
                    onBlur={(e) => handleBlur("lastName", e.target.value)}
                    placeholder="Last Name"
                    aria-invalid={Boolean(errors.lastName)}
                    className={errors.lastName ? "!border-red-500 focus-visible:!ring-red-400/30" : ""}
                  />
                  {errors.lastName && (
                    <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{errors.lastName}</span>
                    </p>
                  )}
                </div>

                {/* Email */}
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="email" className="text-sm font-bold text-gray-700">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => handleFieldChange("email", e.target.value, setEmail)}
                    onBlur={(e) => handleBlur("email", e.target.value)}
                    placeholder="Email"
                    aria-invalid={Boolean(errors.email)}
                    className={errors.email ? "!border-red-500 focus-visible:!ring-red-400/30" : ""}
                  />
                  {errors.email && (
                    <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{errors.email}</span>
                    </p>
                  )}
                </div>

                {/* Phone */}
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="phone" className="text-sm font-bold text-gray-700">
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => handleFieldChange("phone", e.target.value, setPhone)}
                    onBlur={(e) => handleBlur("phone", e.target.value)}
                    placeholder="Phone Number (e.g. 0412 345 678)"
                    aria-invalid={Boolean(errors.phone)}
                    className={errors.phone ? "!border-red-500 focus-visible:!ring-red-400/30" : ""}
                  />
                  {errors.phone && (
                    <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{errors.phone}</span>
                    </p>
                  )}
                </div>

                {/* Postal Delivery Address Fields - only shown when Australia Post is selected */}
                {deliveryOption === "post" && (
                  <>
                    {/* Street Address */}
                    <div className="space-y-1.5 sm:col-span-2">
                      <label htmlFor="street" className="text-sm font-bold text-gray-700">
                        Street Address <span className="text-red-500">*</span>
                      </label>
                      <Input
                        id="street"
                        value={street}
                        onChange={(e) => handleFieldChange("street", e.target.value, setStreet)}
                        onBlur={(e) => handleBlur("street", e.target.value)}
                        placeholder="123 Example St"
                        aria-invalid={Boolean(errors.street)}
                        className={errors.street ? "!border-red-500 focus-visible:!ring-red-400/30" : ""}
                      />
                      {errors.street && (
                        <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>{errors.street}</span>
                        </p>
                      )}
                    </div>

                    {/* Suburb / City */}
                    <div className="space-y-1.5">
                      <label htmlFor="city" className="text-sm font-bold text-gray-700">
                        Suburb / City <span className="text-red-500">*</span>
                      </label>
                      <Input
                        id="city"
                        value={city}
                        onChange={(e) => handleFieldChange("city", e.target.value, setCity)}
                        onBlur={(e) => handleBlur("city", e.target.value)}
                        placeholder="Sydney"
                        aria-invalid={Boolean(errors.city)}
                        className={errors.city ? "!border-red-500 focus-visible:!ring-red-400/30" : ""}
                      />
                      {errors.city && (
                        <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>{errors.city}</span>
                        </p>
                      )}
                    </div>

                    {/* State */}
                    <div className="space-y-1.5">
                      <label htmlFor="state" className="text-sm font-bold text-gray-700">
                        State / Territory <span className="text-red-500">*</span>
                      </label>
                      <select
                        id="state"
                        aria-invalid={Boolean(errors.state)}
                        className={`flex h-9 w-full items-center justify-between rounded-md border ${
                          errors.state
                            ? "!border-red-500 focus:!ring-red-400/30"
                            : "border-input"
                        } bg-background px-3 py-1 text-sm shadow-xs ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
                        value={state}
                        onChange={(e) => handleFieldChange("state", e.target.value, setState)}
                        onBlur={(e) => handleBlur("state", e.target.value)}
                      >
                        <option value="" disabled>Select state</option>
                        <option value="NSW">New South Wales (NSW)</option>
                        <option value="VIC">Victoria (VIC)</option>
                        <option value="QLD">Queensland (QLD)</option>
                        <option value="WA">Western Australia (WA)</option>
                        <option value="SA">South Australia (SA)</option>
                        <option value="TAS">Tasmania (TAS)</option>
                        <option value="ACT">Australian Capital Territory (ACT)</option>
                        <option value="NT">Northern Territory (NT)</option>
                      </select>
                      {errors.state && (
                        <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>{errors.state}</span>
                        </p>
                      )}
                    </div>

                    {/* Postcode */}
                    <div className="space-y-1.5">
                      <label htmlFor="zipCode" className="text-sm font-bold text-gray-700">
                        Postcode <span className="text-red-500">*</span>
                      </label>
                      <Input
                        id="zipCode"
                        value={zipCode}
                        onChange={(e) => handleFieldChange("zipCode", e.target.value, setZipCode)}
                        onBlur={(e) => handleBlur("zipCode", e.target.value)}
                        placeholder="2000"
                        maxLength={4}
                        inputMode="numeric"
                        aria-invalid={Boolean(errors.zipCode)}
                        className={errors.zipCode ? "!border-red-500 focus-visible:!ring-red-400/30" : ""}
                      />
                      {errors.zipCode && (
                        <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>{errors.zipCode}</span>
                        </p>
                      )}
                    </div>

                    {/* Country */}
                    <div className="space-y-1.5">
                      <label htmlFor="country" className="text-sm font-bold text-gray-700">
                        Country <span className="text-red-500">*</span>
                      </label>
                      <select
                        id="country"
                        disabled
                        aria-readonly="true"
                        aria-invalid={Boolean(errors.country)}
                        className={`flex h-9 w-full items-center justify-between rounded-md border ${
                          errors.country
                            ? "!border-red-500 focus:!ring-red-400/30"
                            : "border-input"
                        } bg-background px-3 py-1 text-sm shadow-xs ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
                        value={AUSTRALIAN_COUNTRY}
                        onChange={(e) => handleFieldChange("country", e.target.value, setCountry)}
                        onBlur={(e) => handleBlur("country", e.target.value)}
                      >
                        <option value={AUSTRALIAN_COUNTRY}>{AUSTRALIAN_COUNTRY}</option>
                      </select>
                      <p className="text-xs text-gray-500 mt-1">Shipping is only available within Australia.</p>
                      {errors.country && (
                        <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>{errors.country}</span>
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            <Button
              onClick={handleCheckout}
              disabled={submitting}
              className="w-full bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold h-14 rounded-xl text-lg shadow-lg hover:shadow-xl transition-all cursor-pointer"
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" /> Processing...
                </span>
              ) : (
                `Complete Purchase ($${grandTotal.toFixed(2)})`
              )}
            </Button>
          </div>

          {/* Order Summary */}
          <div className="lg:w-96">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 sticky top-6">
              <h3 className="text-xl font-bold text-gray-800 mb-6">Order Summary</h3>
              <div className="space-y-4 mb-6 max-h-[400px] overflow-y-auto pr-2">
                {cartItems.map((item) => (
                  <div key={item._id} className="flex gap-4 border-b border-gray-100 pb-4 last:border-0">
                    <div className="w-16 h-16 bg-gray-50 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden">
                      {item.designId?.thumbnailUrl ? (
                        <NextImage src={normalizeUploadUrl(item.designId.thumbnailUrl)} alt="Design" width={64} height={64} className="object-contain" />
                      ) : (
                        <span className="text-[10px] text-gray-400">No Image</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-sm text-gray-800 line-clamp-1">{item.designId?.title}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {item.quantity} copies &middot; {item.designId?.category || 'Custom Design'}
                        {item.designId?.pages?.length ? ` · ${item.designId.pages.length} Pages` : (item.designId?.pageCount ? ` · ${item.designId.pageCount} Pages` : '')}
                      </p>
                      <p className="text-sm font-bold text-[#1C75BC] mt-1">${((item.price || 0) * item.quantity).toFixed(2)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-100 pt-4 space-y-2">
                <div className="flex justify-between text-gray-600 text-sm">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-gray-600 text-sm">
                  <span>Delivery</span>
                  {deliveryOption === "post" ? (
                    <span className="font-bold text-[#1C75BC]">$20.00 (Australia Post)</span>
                  ) : deliveryOption === "pickup" ? (
                    <span className="font-bold text-emerald-600">Free (Shop Pick-up)</span>
                  ) : (
                    <span className="text-amber-600 font-semibold text-xs">Please select above</span>
                  )}
                </div>
                <div className="flex justify-between font-bold text-lg text-gray-800 pt-2 border-t border-gray-100 mt-2">
                  <span>Total</span>
                  <span className="text-[#1C75BC]">${grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <PostageNoticeDialog
        open={postageNoticeOpen}
        title={postageNotice.title}
        message={postageNotice.checkoutMessage}
        onClose={() => setPostageNoticeOpen(false)}
        primaryLabel={postageNotice.acceptLabel}
        onPrimary={() => { setPostageNoticeOpen(false); applyDelivery("post"); }}
        secondaryLabel={postageNotice.pickupLabel}
        onSecondary={() => { setPostageNoticeOpen(false); applyDelivery("pickup"); }}
      />
    </div>
  );
}
