import { Suspense } from "react"
import { OtpForm } from "@/components/otp-form"
import { AuthLayout } from "@/components/auth-layout"

export default function OtpPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div>Loading...</div>}>
        <OtpForm />
      </Suspense>
    </AuthLayout>
  )
}
