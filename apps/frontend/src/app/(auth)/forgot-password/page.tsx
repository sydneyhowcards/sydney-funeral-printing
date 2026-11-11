import { Suspense } from "react"

import { ForgotPasswordForm } from "@/components/forgot-password-form"
import { AuthLayout } from "@/components/auth-layout"

export default function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>}>
        <ForgotPasswordForm />
      </Suspense>
    </AuthLayout>
  )
}
