import { Suspense } from "react"

import { AdminLoginForm } from "@/components/admin-login-form"
import { AuthLayout } from "@/components/auth-layout"

export default function AdminLoginPage() {
  return (
    <AuthLayout logoOnly>
      <Suspense fallback={<div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>}>
        <AdminLoginForm />
      </Suspense>
    </AuthLayout>
  )
}
