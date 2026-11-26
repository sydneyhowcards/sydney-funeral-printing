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
import { decodeJwtPayload } from "@/lib/auth-token"

export function OtpForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { login, getApiUrl } = useAuth()

  const [otp, setOtp] = useState("")
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const mode = searchParams.get("mode") || "verify"
  const redirectParam = searchParams.get("redirect")
  const safeRedirect = getSafeRedirectUrl(redirectParam, "/")

  useEffect(() => {
    const timer = setTimeout(() => {
      const savedEmail = localStorage.getItem("sfp-verification-email")
      if (savedEmail) {
        setEmail(savedEmail)
      } else {
        setError("No email found. Please try again.")
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!email) {
      setError("Email is missing.")
      return
    }

    const trimmedOtp = otp.trim()
    if (!/^\d{4}$/.test(trimmedOtp)) {
      setError("Please enter the 4-digit OTP.")
      return
    }

    setLoading(true)

    try {
      const res = await fetch(`${getApiUrl()}/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, oneTimeCode: trimmedOtp }),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || "OTP verification failed")
      }

      if (data.success) {
        if (mode === "reset" && typeof data.data === "string") {
          // data.data contains the reset token
          localStorage.setItem("sfp-reset-token", data.data)
          router.push(buildAuthUrl("/reset-password", redirectParam))
        } else {
          // Account verified
          localStorage.removeItem("sfp-verification-email")
          const accessToken = data.data?.accessToken
          const refreshToken = data.data?.refreshToken
          if (accessToken) {
            const decoded = decodeJwtPayload<{ role?: string }>(accessToken)
            if (decoded?.role === "USER") {
              login(accessToken, refreshToken)
              router.replace(safeRedirect)
              return
            }
          }
          router.push(buildAuthUrl("/login", redirectParam))
        }
      } else {
        throw new Error("Verification failed")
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
          <h1 className="text-2xl font-bold">Enter OTP</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Enter the 4-digit code sent to {email ? email : "your email"}
          </p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-500 p-3 rounded-md text-sm text-center">
            {error}
          </div>
        )}

        <Field>
          <FieldLabel htmlFor="otp">4-Digit OTP</FieldLabel>
          <Input
            id="otp"
            type="text"
            maxLength={4}
            placeholder="••••"
            required
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            className="h-14 text-center text-2xl tracking-widest border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent"
          />
        </Field>
        <Field>
          <Button
            type="submit"
            disabled={loading}
            className="bg-[#4A86E8] hover:bg-[#3b6dc2] text-white h-11 rounded-xl shadow-lg shadow-blue-500/20 w-full mt-2 font-bold tracking-widest uppercase"
          >
            {loading ? "Verifying..." : "Verify OTP"}
          </Button>
        </Field>
        <Field>
          <div className="flex justify-between items-center mt-4">
            <FieldDescription>
              <Link
                href={buildAuthUrl("/forgot-password", redirectParam)}
                className="underline underline-offset-4 text-[#1C75BC] font-bold"
              >
                Wrong email?
              </Link>
            </FieldDescription>
            <FieldDescription>
              <Link
                href={buildAuthUrl("/login", redirectParam)}
                className="underline underline-offset-4 text-[#1C75BC] font-bold"
              >
                Back to Login
              </Link>
            </FieldDescription>
          </div>
        </Field>
      </FieldGroup>
    </form>
  )
}
