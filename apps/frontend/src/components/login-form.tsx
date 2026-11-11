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

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { customerUser, isLoading: isAuthLoading, login, getApiUrl } = useAuth()

  const redirectParam = searchParams.get("redirect")
  const safeRedirect = getSafeRedirectUrl(redirectParam, "/")

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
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
    setLoading(true)

    try {
      const res = await fetch(`${getApiUrl()}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "user" }),
      })
      const data = await res.json()

      if (!res.ok) {
        const msg = (data.message || "").toLowerCase()
        if (msg.includes("verify")) {
          // Automatically send a fresh OTP to their email
          try {
            await fetch(`${getApiUrl()}/auth/resend-verify-email`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email }),
            })
          } catch (e) {
            // ignore failure here
          }

          if (typeof window !== "undefined") {
            localStorage.setItem("sfp-verification-email", email)
          }
          router.push(buildAuthUrl("/otp?mode=verify", redirectParam))
          return
        }
        throw new Error(data.message || "Login failed")
      }

      if (data.success && data.data?.accessToken) {
        try {
          const decoded = JSON.parse(atob(data.data.accessToken.split(".")[1]));
          if (decoded && decoded.role !== "USER") {
            throw new Error("Admin accounts cannot log in here. Please use the Admin Login Portal (/admin/login).");
          }
        } catch (e: any) {
          if (e.message.includes("Admin accounts")) throw e;
        }

        login(data.data.accessToken, data.data.refreshToken)
        router.replace(safeRedirect)
      } else {
        throw new Error("Login failed")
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
          <h1 className="text-2xl font-bold">Login to your account</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Enter your email below to login to your account
          </p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-500 p-3 rounded-md text-sm text-center">
            {error}
            {error.includes("admin") || error.includes("Admin") ? (
              <a href="/admin/login" className="underline font-bold block mt-1.5 text-[#1C75BC]">
                Go to Admin Login &rarr;
              </a>
            ) : null}
          </div>
        )}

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
          <div className="flex items-center">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Link
              href={buildAuthUrl("/forgot-password", redirectParam)}
              className="ml-auto text-sm underline-offset-4 hover:underline text-[#1C75BC]"
            >
              Forgot your password?
            </Link>
          </div>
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
          <Button
            type="submit"
            disabled={loading}
            className="bg-[#4A86E8] hover:bg-[#3b6dc2] text-white h-11 rounded-xl shadow-lg shadow-blue-500/20 w-full mt-2 font-bold tracking-widest uppercase"
          >
            {loading ? "Logging in..." : "Login"}
          </Button>
        </Field>
        <Field>
          <FieldDescription className="text-center mt-4">
            Don&apos;t have an account?{" "}
            <Link
              href={buildAuthUrl("/register", redirectParam)}
              className="underline underline-offset-4 text-[#1C75BC] font-bold"
            >
              Sign up
            </Link>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}
