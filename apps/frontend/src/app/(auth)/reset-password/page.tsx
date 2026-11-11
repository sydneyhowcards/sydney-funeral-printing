import { Suspense } from "react"

import { ResetPasswordForm } from "@/components/reset-password-form"
import { AuthLayout } from "@/components/auth-layout"

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  )
}
