import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  return (
    <form className={cn("flex flex-col gap-6", className)} {...props}>
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Login to your account</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Enter your email below to login to your account
          </p>
        </div>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" type="email" placeholder="m@example.com" required className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent" />
        </Field>
        <Field>
          <div className="flex items-center">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <a
              href="/forgot-password"
              className="ml-auto text-sm underline-offset-4 hover:underline text-[#1C75BC]"
            >
              Forgot your password?
            </a>
          </div>
          <Input id="password" type="password" required className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent" />
        </Field>
        <Field>
          <Button type="submit" className="bg-[#4A86E8] hover:bg-[#3b6dc2] text-white h-11 rounded-xl shadow-lg shadow-blue-500/20 w-full mt-2 font-bold tracking-widest uppercase">
            Login
          </Button>
        </Field>
        <Field>
          <FieldDescription className="text-center mt-4">
            Don&apos;t have an account?{" "}
            <a href="/register" className="underline underline-offset-4 text-[#1C75BC] font-bold">
              Sign up
            </a>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}
