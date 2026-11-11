import { AppSidebar } from "@/components/admin-sidebar/app-sidebar";
import { SiteHeader } from "@/components/admin-sidebar/site-header";
import { RequireAdminAuth } from "@/components/RequireAuth";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequireAdminAuth>
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex flex-1 flex-col min-w-0 overflow-x-hidden">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </RequireAdminAuth>
  );
}
