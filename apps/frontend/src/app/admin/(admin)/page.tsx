import Link from "next/link";
import {
  IconShoppingBag,
  IconCategory,
  IconLayoutGridAdd,
  IconUsers,
  IconFileText,
  IconSettings,
} from "@tabler/icons-react";

const DASHBOARD_LINKS = [
  {
    title: "Customer Orders",
    description: "Inspect print orders, update fulfillment statuses, and edit order designs.",
    href: "/admin/orders",
    icon: IconShoppingBag,
  },
  {
    title: "Product Categories",
    description: "Configure products, print quantities, paper descriptions, and GST-inclusive pricing.",
    href: "/admin/categories",
    icon: IconCategory,
  },
  {
    title: "Template Library",
    description: "Create, organize, and publish memorial booklet, card, and bookmark templates.",
    href: "/admin/add-design",
    icon: IconLayoutGridAdd,
  },
  {
    title: "Website Content",
    description: "Edit public Using AI & Artwork Specifications guidance sections and images.",
    href: "/admin/website-content",
    icon: IconFileText,
  },
  {
    title: "Admin Accounts",
    description: "Manage administrator and designer roles and access statuses.",
    href: "/admin/add-admin",
    icon: IconUsers,
  },
  {
    title: "Portal Settings",
    description: "Update your administrator profile and password credentials.",
    href: "/admin/settings",
    icon: IconSettings,
  },
];

export default function Page() {
  return (
    <div className="flex-1 p-6 md:p-8 space-y-8 bg-[#E8F1F8] min-h-screen text-slate-800">
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">
          Admin Overview
        </h1>
        <p className="text-slate-500 text-sm mt-2 font-medium">
          Quick navigation across Sydney Funeral Printing management tools.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {DASHBOARD_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group bg-white rounded-3xl border border-slate-100 p-6 shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all flex flex-col gap-3"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#1C75BC]/10 text-[#1C75BC] flex items-center justify-center group-hover:bg-[#1C75BC] group-hover:text-white transition-colors">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-black text-slate-900 uppercase tracking-tight">
                {item.title}
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {item.description}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

