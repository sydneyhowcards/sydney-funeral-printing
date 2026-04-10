import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export function OtpForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  return (
    <form className={cn("flex flex-col gap-6", className)} action="/reset-password" {...props}>
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Enter OTP</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Enter the 4-digit code sent to your email
          </p>
        </div>
        <Field>
          <FieldLabel htmlFor="otp">4-Digit OTP</FieldLabel>
          <Input id="otp" type="text" maxLength={4} placeholder="••••" required className="h-14 text-center text-2xl tracking-widest border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent" />
        </Field>
        <Field>
          <Button type="submit" className="bg-[#4A86E8] hover:bg-[#3b6dc2] text-white h-11 rounded-xl shadow-lg shadow-blue-500/20 w-full mt-2 font-bold tracking-widest uppercase">
            Verify OTP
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
