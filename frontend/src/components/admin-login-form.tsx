import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export function AdminLoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  return (
    <form className={cn("flex flex-col gap-6", className)} action="/admin" {...props}>
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Admin Portal</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Enter your credentials to access the admin dashboard.
          </p>
        </div>
        <Field>
          <FieldLabel htmlFor="email">Admin Email</FieldLabel>
          <Input id="email" type="email" placeholder="admin@example.com" required className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent" />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input id="password" type="password" required className="h-11 border-blue-100 bg-white/50 rounded-xl focus:ring-2 focus:ring-blue-400 focus:border-transparent" />
        </Field>
        <Field>
          <Button type="submit" className="bg-slate-900 hover:bg-slate-800 text-white h-11 rounded-xl shadow-lg w-full mt-2 font-bold tracking-widest uppercase">
            Login as Admin
          </Button>
        </Field>
        <Field>
          <FieldDescription className="text-center mt-4">
            <a href="/" className="underline underline-offset-4 text-slate-500 hover:text-slate-900 font-bold transition-colors">
              Return to Public Site
            </a>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}
