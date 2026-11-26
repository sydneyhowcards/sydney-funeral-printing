"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { canAccessAdminPath } from "@sfp/shared-types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { updateCurrentAdmin } from "@/lib/admins-store"
import { getApiUrl } from "@/lib/api-url"
import { decodeJwtPayload } from "@/lib/auth-token"
import { useAuth } from "@/context/AuthContext"
import { getSafeRedirectUrl } from "@/lib/auth-redirect"

const parseJwt = (token: string) => decodeJwtPayload<Record<string, any>>(token)

export function AdminLoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { adminLogin } = useAuth()
  const redirectParam = searchParams.get("redirect")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const apiUrl = getApiUrl()
      const res = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "admin" }),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || "Login failed")
      }

      if (data.success && data.data?.accessToken) {
        const token = data.data.accessToken
        const decoded = parseJwt(token)

        if (!decoded || (decoded.role !== "SUPER_ADMIN" && decoded.role !== "ADMIN" && decoded.role !== "EDITOR")) {
          throw new Error("Unauthorized. Only admins can access this portal.")
        }

        // Map backend role to frontend role
        const frontendRole = decoded.role === "SUPER_ADMIN" ? "Super Admin" : decoded.role === "EDITOR" ? "Editor" : "Admin"

        // Save tokens and update auth context
        adminLogin(token, data.data.refreshToken)

        // Update the mocked store so the rest of the frontend knows who is logged in
        updateCurrentAdmin({
          email: decoded.email,
          role: frontendRole as any,
          name: decoded.email.split("@")[0], // fallback since name might not be in token
        })

        // Redirect back to the requested admin page (if permitted) or default dashboard
        const defaultTarget = decoded.role === "EDITOR" ? "/admin/add-design" : "/admin"
        const candidate = getSafeRedirectUrl(redirectParam, defaultTarget, { portal: "admin" })
        const destination = canAccessAdminPath(decoded.role, candidate) ? candidate : defaultTarget
        router.replace(destination)
      } else {
        throw new Error("Invalid response from server")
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
          <h1 className="text-2xl font-bold">Admin Portal</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Enter your credentials to access the admin dashboard.
          </p>
        </div>
        {error && (
          <div className="bg-red-50 text-red-500 p-3 rounded-md text-sm text-center">
            {error}
          </div>
        )}
        <Field>
          <FieldLabel htmlFor="email">Admin Email</FieldLabel>
          <Input
            id="email"
            type="email"
            placeholder="admin@example.com"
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
          <Button
            type="submit"
            disabled={loading}
            className="bg-slate-900 hover:bg-slate-800 text-white h-11 rounded-xl shadow-lg w-full mt-2 font-bold tracking-widest uppercase"
          >
            {loading ? "Logging in..." : "Login as Admin"}
          </Button>
        </Field>
        <Field>
          <FieldDescription className="text-center mt-4">
            <Link href="/" className="underline underline-offset-4 text-slate-500 hover:text-slate-900 font-bold transition-colors">
              Return to Public Site
            </Link>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}
