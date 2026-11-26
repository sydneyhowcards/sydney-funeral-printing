"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/context/AuthContext"
import { buildAuthUrl, getSafeRedirectUrl } from "@/lib/auth-redirect"
import { toast } from "react-hot-toast"

export function RegisterForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { customerUser, isLoading: isAuthLoading, getApiUrl } = useAuth()

  const redirectParam = searchParams.get("redirect")
  const safeRedirect = getSafeRedirectUrl(redirectParam, "/")

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!isAuthLoading && customerUser) {
      router.replace(safeRedirect)
    }
  }, [isAuthLoading, customerUser, router, safeRedirect])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (password !== confirmPassword) {
      setError("Passwords do not match")
      return
    }

    setLoading(true)

    try {
      const res = await fetch(`${getApiUrl()}/user/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      })
      const data = await res.json()

      if (!res.ok) {
        if (data.message === 'Email already exist!') {
          // Attempt to resend OTP to see if they are just unverified
          try {
            const resendRes = await fetch(`${getApiUrl()}/auth/resend-verify-email`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email }),
            })
            const resendData = await resendRes.json()
            if (resendRes.ok && resendData.success) {
              if (typeof window !== "undefined") {
                localStorage.setItem("sfp-verification-email", email)
              }
              toast.success("An unverified account with this email exists. We sent a new verification code.")
              router.push(buildAuthUrl("/otp?mode=verify", redirectParam))
              return
            }
          } catch (resendErr) {
            // fallback to default error
          }
        }
        throw new Error(data.message || "Registration failed")
      }

      if (data.success) {
        // Redirect to OTP verification page, preserving the redirect target
        if (typeof window !== "undefined") {
          localStorage.setItem("sfp-verification-email", email)
        }
        router.push(buildAuthUrl("/otp?mode=verify", redirectParam))
      } else {
        throw new Error("Registration failed")
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className={cn("flex flex-col gap-6", className)} onSubmit={handleSubmit} {...props}>
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Create an account</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Enter your details below to create your account
          </p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-500 p-3 rounded-md text-sm text-center">
            {error}
          </div>
        )}

        <Field>
          <FieldLabel htmlFor="name">Full Name</FieldLabel>
          <Input
            id="name"
            type="text"
            placeholder="John Doe"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            placeholder="m@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
          <Input
            id="confirm-password"
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent"
          />
        </Field>
        <Field>
          <Button
            type="submit"
            disabled={loading}
            className="bg-[#4A86E8] hover:bg-[#3b6dc2] text-white h-11 rounded-xl shadow-lg shadow-blue-500/20 w-full mt-2 font-bold tracking-widest uppercase"
          >
            {loading ? "Creating..." : "Create Account"}
          </Button>
        </Field>
        <Field>
          <FieldDescription className="text-center mt-4">
            Already have an account?{" "}
            <Link
              href={buildAuthUrl("/login", redirectParam)}
              className="underline underline-offset-4 text-[#1C75BC] font-bold"
            >
              Login
            </Link>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}
