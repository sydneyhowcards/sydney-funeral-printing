"use client"

import { useState, useEffect } from "react"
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

export function OtpForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { getApiUrl } = useAuth()

  const [otp, setOtp] = useState("")
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const mode = searchParams.get("mode") || "verify"

  useEffect(() => {
    const savedEmail = localStorage.getItem("sfp-verification-email")
    if (savedEmail) {
      setEmail(savedEmail)
    } else {
      setError("No email found. Please try again.")
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!email) {
      setError("Email is missing.")
      return
    }

    setLoading(true)

    try {
      const res = await fetch(`${getApiUrl()}/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, oneTimeCode: Number(otp) }),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || "OTP verification failed")
      }

      if (data.success) {
        if (mode === "reset" && data.data) {
          // data.data contains the reset token
          localStorage.setItem("sfp-reset-token", data.data)
          router.push("/reset-password")
        } else {
          // Account verified, go to login
          localStorage.removeItem("sfp-verification-email")
          router.push("/login")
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
              <a href="/forgot-password" className="underline underline-offset-4 text-[#1C75BC] font-bold">
                Wrong email?
              </a>
            </FieldDescription>
            <FieldDescription>
              <a href="/login" className="underline underline-offset-4 text-[#1C75BC] font-bold">
                Back to Login
              </a>
            </FieldDescription>
          </div>
        </Field>
      </FieldGroup>
    </form>
  )
}
