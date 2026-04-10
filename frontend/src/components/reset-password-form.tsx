import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export function ResetPasswordForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  return (
    <form className={cn("flex flex-col gap-6", className)} action="/login" {...props}>
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">New Password</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Create a strong, new password for your account.
          </p>
        </div>
        <Field>
          <FieldLabel htmlFor="new-password">New Password</FieldLabel>
          <Input id="new-password" type="password" required className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent" />
        </Field>
        <Field>
          <FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
          <Input id="confirm-password" type="password" required className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent" />
        </Field>
        <Field>
          <Button type="submit" className="bg-[#1C75BC] hover:bg-[#155a8f] text-white h-11 rounded-xl shadow-lg shadow-blue-500/20 w-full mt-2 font-bold tracking-widest uppercase">
            Update Password
          </Button>
        </Field>
        <Field>
          <FieldDescription className="text-center mt-4">
            <a href="/login" className="underline underline-offset-4 text-[#1C75BC] font-bold">
              Cancel
            </a>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}
