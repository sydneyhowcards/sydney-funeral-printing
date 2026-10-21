"use client";

import * as React from "react";
import { canAccessAdminPath } from "@sfp/shared-types";
import { useAuth } from "@/context/AuthContext";
import {
  IconBrush,
  IconDashboard,
  IconInnerShadowTop,
  IconLayoutGrid,
  IconSettings,
  IconShoppingCart,
  IconUserPlus,
  IconUsers,
  IconPhoto,
} from "@tabler/icons-react";

import { NavMain } from "@/components/admin-sidebar/nav-main";
import { NavSecondary } from "@/components/admin-sidebar/nav-secondary";
import { NavUser } from "@/components/admin-sidebar/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { getCurrentAdmin } from "@/lib/admins-store";

const data = {
  navMain: [
    {
      title: "Dashboard",
      url: "/admin",
      icon: IconDashboard,
    },
    {
      title: "Edit Category",
      url: "/admin/categories",
      icon: IconLayoutGrid,
    },
    {
      title: "Templates",
      url: "/admin/add-design",
      icon: IconBrush,
    },
    {
      title: "Gallery",
      url: "/admin/gallery",
      icon: IconPhoto,
    },
    {
      title: "My Orders",
      url: "/admin/orders",
      icon: IconShoppingCart,
    },
    {
      title: "Add Admin",
      url: "/admin/add-admin",
      icon: IconUserPlus,
    },
  ],
  navSecondary: [
    { title: "Website Content", url: "/admin/website-content", icon: IconSettings },
    {
      title: "Settings",
      url: "/admin/settings",
      icon: IconSettings,
    },
    {
      title: "Storage Settings",
      url: "/admin/settings/storage",
      icon: IconSettings,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuth();
  const [currentUser, setCurrentUser] = React.useState({
    name: "Adnan Mahmud",
    email: "adnan@sydneyfuneralprinting.com.au",
    avatar: ""
  });

  React.useEffect(() => {
    const admin = getCurrentAdmin();
    setCurrentUser({
      name: admin.name,
      email: admin.email,
      avatar: (admin as any).avatar || ""
    });

    // Support listening to settings changes dynamically
    const handleStorageChange = () => {
      const updatedAdmin = getCurrentAdmin();
      setCurrentUser({
        name: updatedAdmin.name,
        email: updatedAdmin.email,
        avatar: (updatedAdmin as any).avatar || ""
      });
    };

    window.addEventListener("storage", handleStorageChange);
    // Custom event to update in the same tab immediately
    window.addEventListener("sfp-admin-updated", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("sfp-admin-updated", handleStorageChange);
    };
  }, []);

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <a href="#">
                <IconUsers className="!size-5" />
                <span className="text-base font-semibold">SFP Admin</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain.filter(item => canAccessAdminPath(user?.role || "", item.url))} />
        <NavSecondary items={data.navSecondary.filter(item => canAccessAdminPath(user?.role || "", item.url))} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={currentUser} />
      </SidebarFooter>
    </Sidebar>
  );
}
