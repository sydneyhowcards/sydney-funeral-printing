"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { 
  getOrders, 
  updateOrderStatus, 
  deleteOrder, 
  type Order 
} from "@/lib/orders-store";
import { 
  IconShoppingCart, 
  IconHourglass, 
  IconLoader, 
  IconTruck, 
  IconSearch, 
  IconTrash, 
  IconBrush, 
  IconEye, 
  IconCalendar,
  IconUser,
  IconMail,
  IconPhone,
  IconX
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Load orders on mount
  useEffect(() => {
    setOrders(getOrders());
  }, []);

  const refreshOrders = () => {
    setOrders(getOrders());
  };

  const handleStatusChange = (orderId: string, status: Order["status"]) => {
    updateOrderStatus(orderId, status);
    refreshOrders();
    if (selectedOrder?.id === orderId) {
      setSelectedOrder(prev => prev ? { ...prev, status } : null);
    }
  };

  const handleDelete = (orderId: string) => {
    if (confirm("Are you sure you want to delete this order? This cannot be undone.")) {
      deleteOrder(orderId);
      refreshOrders();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(null);
      }
    }
  };

  const handleViewDesign = (order: Order) => {
    if (typeof window !== "undefined") {
      // Set the design in localStorage
      localStorage.setItem("admin_editor_design", JSON.stringify(order.designData));
      // Store the active editing order ID
      localStorage.setItem("admin_editing_order_id", order.id);
      
      // Pass bleed and unit settings so the editor loads them correctly
      if (order.bleed != null) {
        localStorage.setItem("admin_editor_bleed", order.bleed.toString());
      }
      if (order.unit) {
        localStorage.setItem("admin_editor_unit", order.unit);
      }
      localStorage.setItem("admin_editor_show_bleed_guides", "true");

      // Redirect to admin editor
      router.push("/admin/admin-editor-v2");
    }
  };

  // Filter & Search Logic
  const filteredOrders = orders.filter((order) => {
    const matchesSearch = 
      order.customerName.toLowerCase().includes(search.toLowerCase()) ||
      order.email.toLowerCase().includes(search.toLowerCase()) ||
      order.orderNumber.toLowerCase().includes(search.toLowerCase());
    
    const matchesStatus = statusFilter === "All" || order.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  // Calculate statistics
  const totalCount = orders.length;
  const pendingCount = orders.filter((o) => o.status === "Pending").length;
  const processingCount = orders.filter((o) => o.status === "Processing").length;
  const dispatchedCount = orders.filter((o) => o.status === "Dispatched").length;

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-AU", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return dateString;
    }
  };

  const getStatusBadgeClass = (status: Order["status"]) => {
    switch (status) {
      case "Pending":
        return "bg-amber-50 text-amber-700 border border-amber-200 shadow-sm";
      case "Processing":
        return "bg-blue-50 text-blue-700 border border-blue-200 shadow-sm";
      case "Dispatched":
        return "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm";
      case "Cancelled":
        return "bg-rose-50 text-rose-700 border border-rose-200 shadow-sm";
      default:
        return "bg-slate-50 text-slate-700 border border-slate-200 shadow-sm";
    }
  };

  return (
    <div className="flex-1 p-6 md:p-8 space-y-8 bg-[#E8F1F8] min-h-screen text-slate-800">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight leading-none uppercase">
            Customer Orders
          </h1>
          <p className="text-slate-500 text-sm mt-2 font-medium">
            Manage card print orders, view customer info, and open edit layouts.
          </p>
        </div>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-600 border border-slate-100">
            <IconShoppingCart className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 leading-none">{totalCount}</div>
            <div className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-wider">Total Orders</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 border border-amber-100">
            <IconHourglass className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 leading-none">{pendingCount}</div>
            <div className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-wider">Pending</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 border border-blue-100">
            <IconLoader className="w-6 h-6 animate-spin" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 leading-none">{processingCount}</div>
            <div className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-wider">Processing</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 border border-emerald-100">
            <IconTruck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 leading-none">{dispatchedCount}</div>
            <div className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-wider">Dispatched</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <Input
            placeholder="Search customer, email or order..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-slate-50/50 border-slate-200 focus-visible:ring-[#1C75BC] rounded-xl text-xs font-semibold"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex gap-1.5 bg-slate-100/80 p-1 rounded-xl w-full md:w-auto overflow-x-auto">
          {["All", "Pending", "Processing", "Dispatched", "Cancelled"].map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase transition-all ${
                statusFilter === tab
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Order No</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Date Placed</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Product Info</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Price</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-black text-slate-800 text-xs">
                      {order.orderNumber}
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-500">
                      {formatDate(order.date)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 text-xs">{order.customerName}</span>
                        <span className="text-[10px] font-semibold text-slate-400 mt-0.5">{order.email}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-800 text-xs">{order.category}</span>
                        <span className="text-[10px] font-semibold text-slate-400 mt-0.5">{order.qty} units</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-black text-[#1C75BC]">
                      {order.price}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <select
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value as any)}
                          className={`text-[10px] font-bold px-2.5 py-1.5 rounded-lg border outline-none cursor-pointer uppercase ${getStatusBadgeClass(order.status)}`}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Processing">Processing</option>
                          <option value="Dispatched">Dispatched</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                          title="View Order Details"
                        >
                          <IconEye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleViewDesign(order)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-[10px] font-bold uppercase transition-all shadow-sm active:scale-95"
                          title="Open Design Editor"
                        >
                          <IconBrush className="w-3.5 h-3.5" />
                          <span>View Design</span>
                        </button>
                        <button
                          onClick={() => handleDelete(order.id)}
                          className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Order"
                        >
                          <IconTrash className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-bold text-xs uppercase tracking-wider">
                    No orders found matching criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-100 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900 uppercase">
                  Order Details: {selectedOrder.orderNumber}
                </h3>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-1">
                  Placed on {formatDate(selectedOrder.date)}
                </p>
              </div>
              <button 
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 hover:text-slate-700"
              >
                <IconX className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Customer details */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Customer Details</h4>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-3">
                  <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                    <IconUser className="w-4 h-4 text-slate-400" />
                    <span>{selectedOrder.customerName}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                    <IconMail className="w-4 h-4 text-slate-400" />
                    <span>{selectedOrder.email}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                    <IconPhone className="w-4 h-4 text-slate-400" />
                    <span>{selectedOrder.phone}</span>
                  </div>
                </div>
              </div>

              {/* Product details */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Product Summary</h4>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Category</div>
                    <div className="text-xs font-black text-slate-800 mt-1">{selectedOrder.category}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quantity</div>
                    <div className="text-xs font-black text-slate-800 mt-1">{selectedOrder.qty} copies</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</div>
                    <div className="text-xs font-black text-slate-800 mt-1 uppercase tracking-wide">{selectedOrder.status}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Price</div>
                    <div className="text-xs font-black text-[#1C75BC] mt-1">{selectedOrder.price}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
              <Button 
                variant="outline" 
                onClick={() => setSelectedOrder(null)}
                className="text-xs font-bold uppercase tracking-wider rounded-xl py-5 border-slate-200"
              >
                Close
              </Button>
              <Button 
                onClick={() => {
                  handleViewDesign(selectedOrder);
                  setSelectedOrder(null);
                }}
                className="bg-[#1C75BC] hover:bg-[#1664a0] text-xs font-bold uppercase tracking-wider rounded-xl py-5 shadow-md flex items-center gap-2"
              >
                <IconBrush className="w-4 h-4" />
                <span>Edit Design</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
