"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowUpRight, Mail, Lock, Clock, Truck, MapPin, Eye, EyeOff, BookOpen, Bookmark, Layers, FileText } from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { fetchCategories, ID_TO_SLUG } from "@/lib/categories-store";
import { normalizeUploadUrl } from "@/lib/image-url";

import { useAuth } from "@/context/AuthContext";
import { decodeJwtPayload } from "@/lib/auth-token";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";

function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input type={show ? "text" : "password"} {...props} className={`pr-10 ${props.className || ''}`} />
      <button
        type="button"
        onClick={() => setShow(!show)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-300 hover:text-[#1C75BC] transition-colors focus:outline-none"
        tabIndex={-1}
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function getCategoryIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes("booklet") || lower.includes("ceremony")) {
    return <BookOpen className="w-8 h-8" />;
  }
  if (lower.includes("bookmark")) {
    return <Bookmark className="w-8 h-8" />;
  }
  if (lower.includes("folded")) {
    return <Layers className="w-8 h-8" />;
  }
  return <FileText className="w-8 h-8" />;
}

export default function Home() {
  const router = useRouter();
  const { user, logout, login, getApiUrl } = useAuth();
  
  const [activeTab, setActiveTab] = useState("login");
  const [forgotStep, setForgotStep] = useState<"email" | "otp" | "password">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotResetToken, setForgotResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [forgotError, setForgotError] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  // Login form state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // Signup form state
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupError, setSignupError] = useState("");

  const [loading, setLoading] = useState(false);
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});

  const handleForgotSendOtp = async () => {
    setForgotError("");
    const email = forgotEmail.trim();
    if (!email) {
      setForgotError("Please enter your email address.");
      return;
    }
    setForgotLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/auth/forget-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to send OTP");
      toast.success("Verification OTP sent to your email.");
      setForgotStep("otp");
    } catch (err: any) {
      setForgotError(err?.message || "Failed to send OTP");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotVerifyOtp = async () => {
    setForgotError("");
    const otp = forgotOtp.trim();
    if (!/^\d{4}$/.test(otp)) {
      setForgotError("Please enter the 4-digit OTP.");
      return;
    }
    setForgotLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail.trim(), oneTimeCode: otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Invalid OTP");
      if (data.success && typeof data.data === "string") {
        setForgotResetToken(data.data);
        setForgotStep("password");
      } else {
        throw new Error("Could not verify reset code.");
      }
    } catch (err: any) {
      setForgotError(err?.message || "OTP verification failed");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotResetPassword = async () => {
    setForgotError("");
    if (newPassword.length < 8) {
      setForgotError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setForgotError("Passwords do not match.");
      return;
    }
    if (!forgotResetToken) {
      setForgotError("Missing reset session. Please restart the reset flow.");
      return;
    }
    setForgotLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/auth/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: forgotResetToken,
        },
        body: JSON.stringify({ newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to reset password");
      }
      setForgotEmail("");
      setForgotOtp("");
      setForgotResetToken("");
      setNewPassword("");
      setConfirmPassword("");
      setForgotStep("email");
      setActiveTab("login");
      toast.success("Password updated. Please sign in with your new password.");
    } catch (err: any) {
      setForgotError(err?.message || "Failed to update password");
    } finally {
      setForgotLoading(false);
    }
  };

  const [categories, setCategories] = useState<{ title: string; image: string; link: string; description?: string }[]>([
    {
      title: "A5 Booklets/Order of Ceremony",
      image: "",
      link: "/pricing?type=booklets",
    },
    {
      title: "Folded Cards",
      image: "",
      link: "/pricing?type=foldedCards",
    },
    {
      title: "Flat Cards",
      image: "",
      link: "/pricing?type=flatCards",
    },
    {
      title: "Bookmarks",
      image: "",
      link: "/pricing?type=bookmarks",
    },
  ]);

  useEffect(() => {
    const initCategories = async () => {
      const loaded = await fetchCategories();
      if (loaded && loaded.length > 0) {
        setCategories(
          loaded.map((cat) => ({
            title: cat.name,
            description: cat.description,
            image: normalizeUploadUrl(cat.image) || '',
            link: `/pricing?type=${cat.slug || ID_TO_SLUG[cat.id] || cat.id}`,
          }))
        );
      }
    };
    initCategories();
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoading(true);

    try {
      const res = await fetch(`${getApiUrl()}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword, portal: "user" }),
      });
      const data = await res.json();

      if (!res.ok) {
        if ((data.message || "").toLowerCase().includes("verify")) {
          try {
            await fetch(`${getApiUrl()}/auth/resend-verify-email`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: loginEmail }),
            });
          } catch (e) {}
          if (typeof window !== "undefined") {
            localStorage.setItem("sfp-verification-email", loginEmail);
          }
          router.push("/otp?mode=verify");
          return;
        }
        throw new Error(data.message || "Login failed");
      }

      if (data.success && data.data?.accessToken) {
        const decoded = decodeJwtPayload<{ role?: string }>(data.data.accessToken);
        if (decoded && decoded.role !== "USER") {
          throw new Error("Admin accounts cannot log in here. Please use the Admin Login Portal (/admin/login).");
        }

        login(data.data.accessToken, data.data.refreshToken);
        // stay on same page
      } else {
        throw new Error("Login failed");
      }
    } catch (err: any) {
      setLoginError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError("");
    setLoading(true);

    try {
      const res = await fetch(`${getApiUrl()}/user/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: signupName, email: signupEmail, password: signupPassword }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.message === 'Email already exist!') {
          try {
            const resendRes = await fetch(`${getApiUrl()}/auth/resend-verify-email`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: signupEmail }),
            });
            const resendData = await resendRes.json();
            if (resendRes.ok && resendData.success) {
              if (typeof window !== "undefined") {
                localStorage.setItem("sfp-verification-email", signupEmail);
              }
              toast.success("An unverified account with this email exists. We sent a new verification code.");
              router.push("/otp?mode=verify");
              return;
            }
          } catch (resendErr) {}
        }
        throw new Error(data.message || "Registration failed");
      }

      if (data.success) {
        if (typeof window !== "undefined") {
          localStorage.setItem("sfp-verification-email", signupEmail);
        }
        router.push("/otp?mode=verify");
      } else {
        throw new Error("Registration failed");
      }
    } catch (err: any) {
      setSignupError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#E8F1F8] pb-24 selection:bg-blue-200 selection:text-blue-900">
      <div className="container mx-auto px-4 pt-16">
        {/* Welcome Header */}
        <div className="container mx-auto text-center mb-16 max-w-5xl">
          <h1 className="text-[26px] md:text-[32px] text-[#1C75BC] font-extrabold leading-tight tracking-tight">
            Welcome to Sydney Funeral Printing –{" "}
            <span className="font-light text-[#1C75BC]/90 block mt-2">
              We are here to help you produce funeral stationery that reflects the life, love, and
              memories of someone special. Our templates enable you to quickly and easily design pieces that honour their legacy in a
              meaningful and personal way
            </span>
          </h1>
          <div className="h-1.5 w-24 bg-gradient-to-r from-blue-400 to-[#1C75BC] mx-auto mt-8 rounded-full opacity-60" />
        </div>

        {/* Product Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-20">
          {categories.map((category, index) => (
            <div key={index} className="flex flex-col items-center group">
              <Link href={category.link} className="w-full">
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden border-2 border-[#1C75BC]/20 shadow-2xl shadow-blue-900/5 group-hover:shadow-blue-500/20 group-hover:border-[#1C75BC]/40 transition-all duration-500 bg-white transform group-hover:-translate-y-2">
                  {category.image && !imgErrors[index] ? (
                    <Image
                      src={category.image}
                      alt={category.title}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-110"
                      onError={() => setImgErrors(prev => ({ ...prev, [index]: true }))}
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-50/80 via-white to-blue-100/50 flex flex-col items-center justify-center pb-8 p-6 text-center">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#1C75BC]/10 to-blue-400/20 border border-[#1C75BC]/20 flex items-center justify-center text-[#1C75BC] shadow-inner group-hover:scale-110 group-hover:bg-[#1C75BC]/15 transition-all duration-500">
                        {getCategoryIcon(category.title)}
                      </div>
                    </div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-[#0070c0]/90 backdrop-blur-sm text-white py-3 shadow-inner text-center text-sm font-semibold tracking-wide">
                    {category.title}
                  </div>
                </div>
              </Link>
              <Button
                asChild
                className="mt-6 bg-gradient-to-r from-[#4A86E8] to-[#1C75BC] hover:from-[#3b6dc2] hover:to-[#155a8f] text-white rounded-full px-10 py-6 flex items-center gap-2 font-bold shadow-lg shadow-blue-500/20 transition-all duration-300 transform group-hover:scale-105"
              >
                <Link href={category.link}>
                  Explore <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              </Button>
            </div>
          ))}
        </div>

        {/* Info & Login Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch mb-20">
          {/* Pick-up Info */}
          <div className="lg:col-span-3 flex flex-col justify-center py-8 px-6 text-center bg-white/40 backdrop-blur-sm rounded-3xl border border-white/60 shadow-xl shadow-blue-900/5">
            <div className="mx-auto w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center mb-4">
              <MapPin className="text-[#1C75BC] w-6 h-6" />
            </div>
            <h3 className="text-[#1C75BC] font-extrabold text-xl leading-tight mb-2 tracking-tight">
              Pick-up at Sydney Funeral Printing
            </h3>
            <p className="text-[#1C75BC] text-xs font-bold mb-1">
              Shop hours: Monday to Friday 9:30am to 5pm
            </p>
            <p className="text-slate-600 text-xs leading-relaxed mb-3">
              Park out front between 10am and 3pm (other times it is a clearway and you may need to park around the corner).
            </p>
            <p className="text-[#1C75BC]/80 text-xs font-semibold italic">
              Or Book your own Uber/Taxi to pick-up
            </p>
          </div>

          {/* Turnaround Info Box */}
          <div className="lg:col-span-3">
            <div className="bg-gradient-to-br from-[#1C75BC] to-[#155a8f] text-white p-10 rounded-3xl flex flex-col items-center justify-center text-center h-full shadow-2xl shadow-blue-900/20 relative overflow-hidden group">
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:bg-white/20 transition-all duration-500" />
              <div className="absolute -left-8 -bottom-8 w-32 h-32 bg-blue-400/20 rounded-full blur-2xl" />
              
              <div className="relative z-10 flex flex-col items-center">
                <Clock className="w-10 h-10 mb-4 opacity-80" />
                <h2 className="text-2xl font-medium tracking-widest uppercase mb-1 opacity-90">Guaranteed</h2>
                <h2 className="text-6xl font-black mb-1 drop-shadow-md">48 Hour</h2>
                <h2 className="text-2xl font-bold tracking-widest uppercase opacity-90">Turnaround</h2>
              </div>
            </div>
          </div>

          {/* Australia Post Info */}
          <div className="lg:col-span-3 flex flex-col items-center justify-between text-center bg-white/40 backdrop-blur-sm rounded-3xl border border-white/60 shadow-xl shadow-blue-900/5 py-8 px-6 space-y-4">
            <div className="space-y-2">
              <Truck className="text-[#1C75BC] w-9 h-9 opacity-70 mx-auto" />
              <p className="text-xs text-[#1C75BC] font-bold leading-relaxed">
                &ldquo;Your job is ready to pick up at Sydney Funeral Printing. Shop hours are Monday to Friday 9:30am to 5pm. You can park out the front between 10am and 3pm other times it is a clearway and you may need to park around the corner&rdquo;
              </p>
            </div>
            <div className="space-y-3 pt-1">
              <Image
                src="/home/austrilia-post.png"
                alt="Australia Post"
                width={160}
                height={55}
                className="w-full max-w-[150px] h-auto object-contain mx-auto"
              />
              <div className="text-[#1C75BC] font-extrabold text-xs max-w-[240px] bg-blue-50/70 py-2 px-3 rounded-full border border-blue-100/60 mx-auto">
                $20 Flat rate for post to Sydney Metro Area
              </div>
            </div>
          </div>

          {/* Login Sidebar */}
          <div className="lg:col-span-3">
            <div className="h-full border border-white/60 rounded-3xl p-8 bg-white/80 backdrop-blur-md shadow-2xl shadow-blue-900/10 flex flex-col">
              {user ? (
                <div className="flex flex-col h-full items-center justify-center space-y-6 animate-in fade-in zoom-in duration-500">
                  <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center shadow-inner">
                    <Lock className="w-10 h-10 text-[#1C75BC]" />
                  </div>
                  <div className="text-center space-y-2">
                    <h2 className="text-[#1C75BC] text-2xl font-black leading-tight">Welcome Back!</h2>
                    <p className="text-sm font-semibold text-gray-600">{user.email}</p>
                    <p className="text-xs text-gray-400 bg-gray-100 px-3 py-1 rounded-full inline-block mt-2">
                      Role: {user.role.toUpperCase()}
                    </p>
                  </div>
                  <Button 
                    onClick={() => logout()}
                    className="w-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-black text-sm uppercase tracking-widest rounded-xl h-11 shadow-sm mt-4 transition-all"
                  >
                    Logout
                  </Button>
                </div>
              ) : (
                <>
                  <h2 className="text-[#1C75BC] text-2xl font-black text-center mb-6 leading-tight flex items-center justify-center gap-2">
                    <Lock className="w-5 h-5" />
                    {activeTab === "login" ? "Login To Website" : 
                     activeTab === "signup" ? "Create New Account" : 
                     activeTab === "forgot" ? (
                       forgotStep === "email" ? "Reset Password" : 
                       forgotStep === "otp" ? "Enter OTP" : 
                       "New Password"
                     ) : "Change Password"}
                  </h2>

                  <Tabs value={activeTab} className="w-full" onValueChange={setActiveTab}>
                    <TabsList className="flex w-full justify-center bg-blue-50/50 p-1 rounded-2xl mb-8">
                      <TabsTrigger
                        value="login"
                        className="flex-1 rounded-xl text-xs font-black uppercase tracking-wider data-[state=active]:bg-white data-[state=active]:text-[#1C75BC] data-[state=active]:shadow-sm transition-all"
                      >
                        Login
                      </TabsTrigger>
                      <TabsTrigger
                        value="signup"
                        className="flex-1 rounded-xl text-xs font-black uppercase tracking-wider data-[state=active]:bg-white data-[state=active]:text-[#1C75BC] data-[state=active]:shadow-sm transition-all"
                      >
                        Sign Up
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="login" className="mt-0 focus-visible:outline-none">
                      <form className="space-y-5" onSubmit={handleLoginSubmit}>
                        <div className="space-y-2">
                          <Label htmlFor="email" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                            <Mail className="w-3.5 h-3.5" /> Email
                          </Label>
                          <Input
                            id="email"
                            type="email"
                            required
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            placeholder="your@email.com"
                            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="password" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                            <Lock className="w-3.5 h-3.5" /> Password
                          </Label>
                          <PasswordInput
                            id="password"
                            required
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="••••••••"
                            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                          />
                        </div>
                        {loginError && (
                          <div className="text-xs text-red-500 font-semibold text-center space-y-1">
                            <p>{loginError}</p>
                            {(loginError.includes("admin") || loginError.includes("Admin")) && (
                              <a href="/admin/login" className="text-[#1C75BC] underline font-bold block">
                                Go to Admin Login &rarr;
                              </a>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-2">
                          <Button disabled={loading} type="submit" className="bg-[#4A86E8] hover:bg-[#3b6dc2] text-white px-8 font-black text-sm uppercase tracking-widest rounded-xl h-11 shadow-lg shadow-blue-500/20 active:scale-95 transition-all">
                            {loading ? "..." : "Login"}
                          </Button>
                          <a href="#" onClick={(e) => { e.preventDefault(); setActiveTab("forgot"); setForgotStep("email"); }} className="text-[#1C75BC] text-[10px] hover:underline font-black uppercase tracking-tighter opacity-70 hover:opacity-100 transition-opacity">
                            Forgot Password?
                          </a>
                        </div>
                      </form>
                    </TabsContent>

                    <TabsContent value="signup" className="mt-0 focus-visible:outline-none">
                      <form className="space-y-5" onSubmit={handleSignupSubmit}>
                        <div className="space-y-2">
                          <Label htmlFor="signup-name" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                            Name
                          </Label>
                          <Input
                            id="signup-name"
                            required
                            value={signupName}
                            onChange={(e) => setSignupName(e.target.value)}
                            placeholder="John Doe"
                            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="signup-email" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                            <Mail className="w-3.5 h-3.5" /> Email
                          </Label>
                          <Input
                            id="signup-email"
                            type="email"
                            required
                            value={signupEmail}
                            onChange={(e) => setSignupEmail(e.target.value)}
                            placeholder="your@email.com"
                            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="signup-password" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                            <Lock className="w-3.5 h-3.5" /> Password
                          </Label>
                          <PasswordInput
                            id="signup-password"
                            required
                            value={signupPassword}
                            onChange={(e) => setSignupPassword(e.target.value)}
                            placeholder="Create a password"
                            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                          />
                        </div>
                        {signupError && <p className="text-xs text-red-500 font-semibold text-center">{signupError}</p>}
                        <Button disabled={loading} type="submit" className="w-full bg-[#4A86E8] hover:bg-[#3b6dc2] text-white font-black text-sm uppercase tracking-widest rounded-xl h-11 mt-2 shadow-lg shadow-blue-500/20 active:scale-95 transition-all">
                          {loading ? "Wait..." : "Create Account"}
                        </Button>
                      </form>
                    </TabsContent>

                    <TabsContent value="forgot" className="mt-0 focus-visible:outline-none">
                      {forgotError && (
                        <div className="mb-3 bg-red-50 text-red-600 px-3 py-2 rounded-xl text-xs font-semibold text-center">
                          {forgotError}
                        </div>
                      )}
                      {forgotStep === "email" && (
                        <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                          <p className="text-[#1C75BC]/80 text-xs font-semibold text-center mb-2">
                            Enter your email and we&apos;ll send you a 4-digit OTP to reset your password.
                          </p>
                          <div className="space-y-2">
                            <Label htmlFor="reset-email" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                              <Mail className="w-3.5 h-3.5" /> Email
                            </Label>
                            <Input
                              id="reset-email"
                              type="email"
                              value={forgotEmail}
                              onChange={(e) => setForgotEmail(e.target.value)}
                              placeholder="your@email.com"
                              className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                            />
                          </div>
                          <div className="flex flex-col gap-2 pt-2">
                            <Button
                              type="button"
                              disabled={forgotLoading}
                              onClick={handleForgotSendOtp}
                              className="w-full bg-[#4A86E8] hover:bg-[#3b6dc2] text-white font-black text-sm uppercase tracking-widest rounded-xl h-11 shadow-lg shadow-blue-500/20 active:scale-95 transition-all"
                            >
                              {forgotLoading ? "Sending..." : "Send OTP"}
                            </Button>
                            <div className="text-center mt-2">
                              <a href="#" onClick={(e) => { e.preventDefault(); setForgotError(""); setActiveTab("login"); }} className="text-[#1C75BC] text-[10px] hover:underline font-black uppercase tracking-tighter opacity-70 hover:opacity-100 transition-opacity">
                                Back to Login
                              </a>
                            </div>
                          </div>
                        </div>
                      )}

                      {forgotStep === "otp" && (
                        <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                          <p className="text-[#1C75BC]/80 text-xs font-semibold text-center mb-2">
                            Enter the 4-digit code sent to {forgotEmail || "your email"}.
                          </p>
                          <div className="space-y-2">
                            <Label htmlFor="reset-otp" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                              <Lock className="w-3.5 h-3.5" /> 4-Digit OTP
                            </Label>
                            <Input
                              id="reset-otp"
                              maxLength={4}
                              value={forgotOtp}
                              onChange={(e) => setForgotOtp(e.target.value)}
                              placeholder="••••"
                              className="h-14 text-center text-2xl tracking-widest border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                            />
                          </div>
                          <div className="flex flex-col gap-2 pt-2">
                            <Button
                              type="button"
                              disabled={forgotLoading}
                              onClick={handleForgotVerifyOtp}
                              className="w-full bg-[#4A86E8] hover:bg-[#3b6dc2] text-white font-black text-sm uppercase tracking-widest rounded-xl h-11 shadow-lg shadow-blue-500/20 active:scale-95 transition-all"
                            >
                              {forgotLoading ? "Verifying..." : "Verify OTP"}
                            </Button>
                            <div className="flex justify-between items-center mt-2 px-1">
                              <a href="#" onClick={(e) => { e.preventDefault(); setForgotError(""); setForgotStep("email"); }} className="text-[#1C75BC] text-[10px] hover:underline font-black uppercase tracking-tighter opacity-70 hover:opacity-100 transition-opacity">
                                Wrong email?
                              </a>
                              <a href="#" onClick={(e) => { e.preventDefault(); setForgotError(""); setActiveTab("login"); }} className="text-[#1C75BC] text-[10px] hover:underline font-black uppercase tracking-tighter opacity-70 hover:opacity-100 transition-opacity">
                                Back to Login
                              </a>
                            </div>
                          </div>
                        </div>
                      )}

                      {forgotStep === "password" && (
                        <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                          <p className="text-[#1C75BC]/80 text-xs font-semibold text-center mb-2">
                            Create a strong, new password.
                          </p>
                          <div className="space-y-2">
                            <Label htmlFor="new-password" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                              <Lock className="w-3.5 h-3.5" /> New Password
                            </Label>
                            <PasswordInput
                              id="new-password"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="••••••••"
                              className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="confirm-password" className="text-[#1C75BC] text-sm font-black flex items-center gap-2 ml-1">
                              <Lock className="w-3.5 h-3.5 text-blue-400" /> Confirm Password
                            </Label>
                            <PasswordInput
                              id="confirm-password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="••••••••"
                              className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                            />
                          </div>
                          <div className="flex flex-col gap-2 pt-2">
                            <Button
                              type="button"
                              disabled={forgotLoading}
                              onClick={handleForgotResetPassword}
                              className="w-full bg-[#1C75BC] hover:bg-[#155a8f] text-white font-black text-sm uppercase tracking-widest rounded-xl h-11 shadow-lg shadow-blue-500/20 active:scale-95 transition-all"
                            >
                              {forgotLoading ? "Updating..." : "Update Password"}
                            </Button>
                            <div className="text-center mt-2">
                              <a href="#" onClick={(e) => { e.preventDefault(); setActiveTab("login"); }} className="text-[#1C75BC] text-[10px] hover:underline font-black uppercase tracking-tighter opacity-70 hover:opacity-100 transition-opacity">
                                Cancel
                              </a>
                            </div>
                          </div>
                        </div>
                      )}

                    </TabsContent>
                  </Tabs>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Bottom CTA Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {[
            { href: "/using-ai-artwork-specifications", label: "Using AI" },
            { href: "/artwork-specifications", label: "Artwork Specifications" },
          ].map(({ href, label }) => (
            <Button
              key={href}
              asChild
              className="group relative overflow-hidden bg-white hover:bg-white text-[#1C75BC] py-10 text-xl font-black uppercase tracking-wider rounded-3xl border-2 border-[#1C75BC] shadow-2xl shadow-blue-900/10 transition-all duration-500"
            >
              <Link href={href}>
                <span className="relative z-10 transition-colors duration-500 group-hover:text-white">{label}</span>
                <div className="absolute inset-0 bg-[#1C75BC] translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-out" />
              </Link>
            </Button>
          ))}
          <Button
            asChild
            className="group relative overflow-hidden bg-[#1C75BC] hover:bg-[#155a8f] text-white py-10 text-xl font-black uppercase tracking-wider rounded-3xl shadow-2xl shadow-blue-900/20 transition-all duration-500 border-2 border-[#1C75BC]"
          >
            <Link href="/instant-quote">
              <span className="relative z-10 flex flex-col items-center">
                <span>VIEW PRICING</span>
                <span className="text-sm font-medium lowercase tracking-normal opacity-80 group-hover:opacity-100 transition-opacity">Get instant quote</span>
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-blue-400/20 to-transparent -translate-x-full group-hover:translate-x-0 transition-transform duration-700 ease-out" />
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
