import { GalleryVerticalEnd } from "lucide-react"
import Link from "next/link"
import Image from "next/image"

/** `logoOnly` leaves out the picture and centres the logo above the form. */
export function AuthLayout({ children, logoOnly = false }: { children: React.ReactNode; logoOnly?: boolean }) {
  if (logoOnly) {
    return (
      <div className="flex min-h-svh flex-col items-center gap-12 p-6 pt-12 md:pt-20">
        <Link href="/" className="flex flex-col items-center gap-3 text-center md:flex-row">
          <Image src="/logo.png" alt="" width={120} height={100} priority className="h-20 w-auto object-contain md:h-24" />
          <span className="gotham-black text-3xl leading-tight text-[#1C75BC] md:text-5xl">Sydney Funeral <strong className="font-black">Printing</strong></span>
        </Link>
        <div className="w-full max-w-xs xl:max-w-md">{children}</div>
      </div>
    )
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <Link href="/" className="flex items-center gap-2 font-medium text-[#1C75BC]">
            <div className="flex items-center justify-center rounded-md bg-white p-0.5 shadow-sm border border-blue-100">
              <Image 
                src="/logo.png" 
                alt="Sydney Funeral Printing" 
                width={24} 
                height={24} 
                style={{ width: "auto", height: "auto" }}
                className="rounded-md object-contain" 
              />
            </div>
            <span className="font-black tracking-tight text-xl">Sydney Funeral Printing</span>
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs xl:max-w-md">
            {children}
          </div>
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block">
        <Image
          src="/auth/auth.png"
          alt="Sydney Funeral Printing Authenticaton"
          fill
          priority
          sizes="(max-width: 1024px) 0vw, 50vw"
          className="absolute inset-0 h-full w-full object-cover dark:brightness-[0.2] dark:grayscale"
        />
        <div className="absolute inset-0 bg-[#E8F1F8]/10 mix-blend-multiply z-10" />
      </div>
    </div>
  )
}
