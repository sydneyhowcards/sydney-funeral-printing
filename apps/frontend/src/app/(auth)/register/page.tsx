import { Suspense } from "react"

import { RegisterForm } from "@/components/register-form"
import { AuthLayout } from "@/components/auth-layout"

export default function RegisterPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>}>
        <RegisterForm />
      </Suspense>
    </AuthLayout>
  )
}
