"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { RequireCustomerAuth } from "@/components/RequireAuth";
import { buildLoginRedirectUrl, getCurrentBrowserUrl } from "@/lib/auth-redirect";
import { useRouter } from "next/navigation";
import { getUserProfile, updateUserProfile } from "@/lib/profile-api";
import { getMyOrders } from "@/lib/orders-api";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import { Loader2, AlertCircle } from "lucide-react";
import {
  AUSTRALIAN_COUNTRY,
  AUSTRALIAN_STATES,
  isValidAustralianPhone,
  isValidAustralianPostcode,
  isValidAustralianState,
} from "@sfp/shared-types";

interface ProfileErrors {
  name?: string;
  phone?: string;
  state?: string;
  zipCode?: string;
}

export default function ProfilePage() {
  return (
    <RequireCustomerAuth>
      <ProfileContent />
    </RequireCustomerAuth>
  );
}

function ProfileContent() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"settings" | "orders">("settings");
  const [orders, setOrders] = useState<any[]>([]);
  const [errors, setErrors] = useState<ProfileErrors>({});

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

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace(buildLoginRedirectUrl(getCurrentBrowserUrl()));
    }
  }, [user, isAuthLoading, router]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) {
        setIsLoading(false);
        return;
      }
      try {
        const [profileData, ordersData] = await Promise.all([
          getUserProfile(),
          getMyOrders().catch(() => []),
        ]);

        if (profileData) {
          const rawState = (profileData.shippingAddress?.state || "").trim().toUpperCase();
          setFormData({
            name: profileData.name || "",
            email: profileData.email || "",
            phone: profileData.phone || "",
            street: profileData.shippingAddress?.street || "",
            city: profileData.shippingAddress?.city || "",
            state: isValidAustralianState(rawState) ? rawState : "",
            zipCode: profileData.shippingAddress?.zipCode || "",
            country: AUSTRALIAN_COUNTRY,
          });
        }
        setOrders(ordersData || []);
      } catch (err) {
        toast.error("Failed to load profile data.");
      } finally {
        setIsLoading(false);
      }
    };

    if (!isAuthLoading) {
      fetchProfile();
    }
  }, [user, isAuthLoading]);

  const validateField = (field: keyof ProfileErrors, value: string): string => {
    const trimmed = value.trim();
    switch (field) {
      case "name":
        if (!trimmed) return "Full name is required";
        return "";
      case "phone":
        if (trimmed && !isValidAustralianPhone(trimmed)) {
          return "Please enter a valid Australian phone number (e.g. 0412 345 678 or (02) 9123 4567)";
        }
        return "";
      case "state":
        if (trimmed && !isValidAustralianState(trimmed)) {
          return "Please select a valid Australian state or territory";
        }
        return "";
      case "zipCode":
        if (trimmed && !isValidAustralianPostcode(trimmed)) {
          return "Australian postcode must be 4 digits (e.g. 2000)";
        }
        return "";
      default:
        return "";
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === "country") return;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name in errors && errors[name as keyof ProfileErrors]) {
      const err = validateField(name as keyof ProfileErrors, value);
      setErrors((prev) => ({ ...prev, [name]: err || undefined }));
    }
  };

  const handleBlur = (field: keyof ProfileErrors, value: string) => {
    const err = validateField(field, value);
    setErrors((prev) => ({ ...prev, [field]: err || undefined }));
  };

  const validateAll = (): boolean => {
    const newErrors: ProfileErrors = {};
    const nameErr = validateField("name", formData.name);
    if (nameErr) newErrors.name = nameErr;
    const phoneErr = validateField("phone", formData.phone);
    if (phoneErr) newErrors.phone = phoneErr;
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
      toast.success("Profile updated successfully!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isAuthLoading || !user || isLoading) {
    return (
      <div className="min-h-screen pt-24 pb-12 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1C75BC]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-12 bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-[#1C75BC] mb-6">My Profile</h1>

        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-200 mb-8 gap-4">
          <button
            onClick={() => setActiveTab("settings")}
            className={`pb-4 px-2 font-bold text-sm uppercase tracking-wider border-b-2 transition-all ${
              activeTab === "settings"
                ? "border-[#1C75BC] text-[#1C75BC]"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            Profile Settings
          </button>
          <button
            onClick={() => setActiveTab("orders")}
            className={`pb-4 px-2 font-bold text-sm uppercase tracking-wider border-b-2 transition-all ${
              activeTab === "orders"
                ? "border-[#1C75BC] text-[#1C75BC]"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            My Orders ({orders.length})
          </button>
        </div>

        {activeTab === "settings" ? (
          <form onSubmit={handleSubmit} className="bg-white p-6 md:p-8 rounded-xl shadow-md space-y-8">

          {/* Personal Information */}
          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-4 border-b pb-2">Personal Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("name", e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none ${errors.name ? "border-red-500" : ""}`}
                  required
                />
                {errors.name && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errors.name}</span>
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  disabled
                  className="w-full px-4 py-2 border rounded-lg bg-gray-100 text-gray-500 outline-none cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number (Australia)</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("phone", e.target.value)}
                  placeholder="e.g. 0412 345 678 or (02) 9123 4567"
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none ${errors.phone ? "border-red-500" : ""}`}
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

          {/* Shipping Information */}
          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-4 border-b pb-2">Australian Shipping Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Street Address</label>
                <input
                  type="text"
                  name="street"
                  value={formData.street}
                  onChange={handleChange}
                  placeholder="e.g. 123 Victoria Rd"
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Suburb / City</label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="e.g. Drummoyne"
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">State / Territory</label>
                <select
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("state", e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none bg-white ${errors.state ? "border-red-500" : ""}`}
                >
                  <option value="">Select Australian State / Territory</option>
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
                <label className="block text-sm font-medium text-gray-700 mb-1">Postcode</label>
                <input
                  type="text"
                  name="zipCode"
                  value={formData.zipCode}
                  onChange={handleChange}
                  onBlur={(e) => handleBlur("zipCode", e.target.value)}
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="e.g. 2047"
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1C75BC] outline-none ${errors.zipCode ? "border-red-500" : ""}`}
                />
                {errors.zipCode && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errors.zipCode}</span>
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                <select
                  name="country"
                  value={AUSTRALIAN_COUNTRY}
                  disabled
                  aria-readonly="true"
                  className="w-full px-4 py-2 border rounded-lg bg-gray-100 text-gray-700 outline-none cursor-not-allowed"
                >
                  <option value={AUSTRALIAN_COUNTRY}>{AUSTRALIAN_COUNTRY}</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">Shipping and profile addresses are only available within Australia.</p>
              </div>
            </div>
          </section>

          <div className="flex justify-end pt-4 border-t">
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-[#1C75BC] hover:bg-[#15609c] text-white px-8 py-2 rounded-lg font-medium shadow-md transition-all flex items-center"
            >
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
        ) : (
          <div className="bg-white rounded-xl shadow-md p-6 md:p-8 overflow-hidden">
            <h2 className="text-xl font-semibold text-gray-900 mb-6 border-b pb-2 uppercase tracking-wide">Order History</h2>
            {orders.length === 0 ? (
              <p className="text-gray-500 text-center py-8">You haven't placed any orders yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs font-bold text-gray-400 uppercase tracking-wider">
                      <th className="py-4 pr-4">Order Number</th>
                      <th className="py-4 px-4">Date</th>
                      <th className="py-4 px-4">Items / Products</th>
                      <th className="py-4 px-4">Total</th>
                      <th className="py-4 px-4">Payment</th>
                      <th className="py-4 pl-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 text-xs font-semibold text-gray-700">
                    {orders.map((order) => (
                      <tr key={order._id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="py-4 pr-4 font-bold text-gray-900">{order.orderNumber}</td>
                        <td className="py-4 px-4 text-gray-500">
                          {new Date(order.createdAt).toLocaleDateString("en-AU", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </td>
                        <td className="py-4 px-4">
                          <div className="space-y-1">
                            {order.items?.map((item: any, idx: number) => (
                              <div key={idx}>
                                {item.title} <span className="text-gray-400">({item.quantity} copies &middot; {item.category}{item.pageCount ? ` &middot; ${item.pageCount} Pages` : ''})</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-4 px-4 font-bold text-[#1C75BC]">
                          ${order.totalPrice?.toFixed(2)}
                        </td>
                        <td className="py-4 px-4">
                          <span className={`px-2 py-1 rounded text-[10px] uppercase font-bold ${
                            order.paymentStatus === "Paid"
                              ? "bg-green-100 text-green-700"
                              : "bg-amber-100 text-amber-700"
                          }`}>
                            {order.paymentStatus}
                          </span>
                        </td>
                        <td className="py-4 pl-4 text-right">
                          <span className={`px-2 py-1 rounded text-[10px] uppercase font-bold ${
                            order.status === "Dispatched"
                              ? "bg-emerald-100 text-emerald-700"
                              : order.status === "Processing"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-gray-100 text-gray-600"
                          }`}>
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
