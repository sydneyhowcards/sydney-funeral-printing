"use client";

import importedProject from "../../public/project/project-1779217209657.json";

export interface Order {
  id: string;
  orderNumber: string;
  date: string;
  customerName: string;
  email: string;
  phone: string;
  category: string;
  qty: number;
  price: string;
  status: "Pending" | "Processing" | "Dispatched" | "Cancelled";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  designData: any[];
  bleed?: number;
  unit?: "mm" | "px" | "pt";
}

const ORDERS_KEY = "sfp_orders";

// Helper to generate a default card design matching fabric structure
const createDefaultMockDesign = (title: string, subtitle: string) => {
  return [
    {
      id: 1,
      name: "Front Page",
      width: 419.5, // A5 size in pt (approx)
      height: 595.3,
      backgroundImage: null,
      hasContent: true,
      canvasData: {
        version: "6.0.0-beta.7",
        objects: [
          {
            type: "textbox",
            left: 60,
            top: 150,
            width: 300,
            height: 80,
            fill: "#2C3E50",
            fontSize: 28,
            fontWeight: "bold",
            fontFamily: "Outfit",
            textAlign: "center",
            text: title,
            selectable: true,
            id: "text-title"
          },
          {
            type: "textbox",
            left: 60,
            top: 260,
            width: 300,
            height: 60,
            fill: "#7F8C8D",
            fontSize: 16,
            fontFamily: "Outfit",
            textAlign: "center",
            text: subtitle,
            selectable: true,
            id: "text-subtitle"
          },
          {
            type: "textbox",
            left: 60,
            top: 420,
            width: 300,
            height: 40,
            fill: "#95A5A6",
            fontSize: 12,
            fontFamily: "Outfit",
            textAlign: "center",
            text: "Forever In Our Hearts",
            selectable: true,
            id: "text-footer"
          }
        ]
      }
    }
  ];
};

const getMockOrders = (): Order[] => {
  return [
    {
      id: "order-1",
      orderNumber: "SFP-948271",
      date: "2026-05-18T10:30:00.000Z",
      customerName: "Adnan Mahmud",
      email: "adnan@example.com",
      phone: "+61 412 345 678",
      category: "Folded Card",
      qty: 200,
      price: "$268.00",
      status: "Processing",
      designData: importedProject.pages,
      bleed: (importedProject as any).bleed ?? 5,
      unit: ((importedProject as any).unit as "mm" | "px" | "pt") ?? "mm"
    },
    {
      id: "order-2",
      orderNumber: "SFP-382910",
      date: "2026-05-19T14:15:00.000Z",
      customerName: "Sarah Connor",
      email: "sarah.connor@sky.net",
      phone: "+61 498 765 432",
      category: "Single Page Card",
      qty: 100,
      price: "$120.00",
      status: "Pending",
      designData: createDefaultMockDesign("In Loving Memory Of", "Sarah Connor\n1965 - 2026")
    },
    {
      id: "order-3",
      orderNumber: "SFP-729104",
      date: "2026-05-19T17:45:00.000Z",
      customerName: "Michael Chang",
      email: "m.chang@alliance.org",
      phone: "+61 401 982 736",
      category: "Bookmark",
      qty: 300,
      price: "$195.00",
      status: "Dispatched",
      designData: createDefaultMockDesign("Eternal Remembrance", "Grace Chang\n1948 - 2026")
    }
  ];
};

export function getOrders(): Order[] {
  if (typeof window === "undefined") return [];
  const stored = localStorage.getItem(ORDERS_KEY);
  if (!stored) {
    const mocks = getMockOrders();
    localStorage.setItem(ORDERS_KEY, JSON.stringify(mocks));
    return mocks;
  }
  try {
    const parsed = JSON.parse(stored);
    let updated = false;
    const synced = parsed.map((o: any) => {
      if (o.id === "order-1" || o.orderNumber === "SFP-948271") {
        // Sync design data
        if (JSON.stringify(o.designData) !== JSON.stringify(importedProject.pages)) {
          o.designData = importedProject.pages;
          updated = true;
        }
        // Sync bleed and unit from project file
        const projectBleed = (importedProject as any).bleed ?? 5;
        const projectUnit = (importedProject as any).unit ?? "mm";
        if (o.bleed !== projectBleed || o.unit !== projectUnit) {
          o.bleed = projectBleed;
          o.unit = projectUnit;
          updated = true;
        }
      }
      return o;
    });
    if (updated) {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(synced));
    }
    return synced;
  } catch (e) {
    console.error("Failed to parse orders from localStorage", e);
    return [];
  }
}

export function saveOrders(orders: Order[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}

export function addOrder(orderData: Omit<Order, "id" | "orderNumber" | "date">): Order {
  const orders = getOrders();
  const randNum = Math.floor(100000 + Math.random() * 900000);
  const newOrder: Order = {
    ...orderData,
    id: `order-${Date.now()}`,
    orderNumber: `SFP-${randNum}`,
    date: new Date().toISOString()
  };
  orders.unshift(newOrder);
  saveOrders(orders);
  return newOrder;
}

export function updateOrderStatus(id: string, status: Order["status"]): void {
  const orders = getOrders();
  const updated = orders.map((o) => (o.id === id ? { ...o, status } : o));
  saveOrders(updated);
}

export function updateOrderDesign(id: string, designData: any[]): void {
  const orders = getOrders();
  const updated = orders.map((o) => (o.id === id ? { ...o, designData } : o));
  saveOrders(updated);
}

export function deleteOrder(id: string): void {
  const orders = getOrders();
  const filtered = orders.filter((o) => o.id !== id);
  saveOrders(filtered);
}
