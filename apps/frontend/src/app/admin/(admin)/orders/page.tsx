"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminGetAllOrders,
  adminUpdateOrderStatus,
  adminDeleteOrder,
  adminTogglePrintingStatus,
  adminRefundOrder,
  adminGetArtworkInProgress,
  adminMarkArtworkDownloaded,
  type ArtworkInProgress
} from "@/lib/orders-api";
import { getUserDesign } from "@/lib/user-designs-api";
import { toast } from "react-hot-toast";
import {
  IconSearch,
  IconTrash,
  IconBrush,
  IconEye,
  IconCalendar,
  IconUser,
  IconMail,
  IconPhone,
  IconX,
  IconReceiptRefund,
  IconPrinter,
  IconDownload,
  IconLoader2
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PdfPreviewModal } from "@/components/ui/PdfPreviewModal";
import { normalizeUploadUrl } from "@/lib/image-url";
import { downloadDesignPdf } from "@/lib/download-design-pdf";
import { ArtworkInProgressPanel } from "@/components/admin/ArtworkInProgressPanel";

const ALL_TAB = "All orders";
const ARTWORK_TAB = "Artwork in progress";
const PRINT_TAB = "Ready to print";

/** Paid, still active, and with at least one item not yet marked as printed. */
const isReadyToPrint = (order: { status: string; items?: { printingStatus?: string }[] }) =>
  ["Pending", "Processing"].includes(order.status) &&
  (order.items || []).some((item) => item.printingStatus !== "Done");

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [artwork, setArtwork] = useState<ArtworkInProgress | null>(null);
  const [artworkError, setArtworkError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(ARTWORK_TAB);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [previewingPdf, setPreviewingPdf] = useState<{
    url: string;
    title: string;
    category?: string;
    pageCount?: number;
  } | null>(null);

  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null);
  const [choosingArtwork, setChoosingArtwork] = useState<any | null>(null);

  const refreshOrders = async () => {
    try {
      const data = await adminGetAllOrders();
      setOrders(data || []);
    } catch (err) {
      console.error("Failed to load orders", err);
      toast.error(err instanceof Error ? err.message : "Failed to load orders");
    }
  };

  // Loaded with the page so its number shows on the button straight away.
  useEffect(() => {
    let active = true;
    adminGetArtworkInProgress()
      .then((result) => active && setArtwork(result))
      .catch((err) => active && setArtworkError(err instanceof Error ? err.message : "Failed to load artwork in progress"));
    return () => {
      active = false;
    };
  }, []);

  // Load orders on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      refreshOrders();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleStatusChange = async (orderId: string, status: any) => {
    try {
      await adminUpdateOrderStatus(orderId, status);
      refreshOrders();
      if (selectedOrder?._id === orderId) {
        setSelectedOrder((prev: any) => prev ? { ...prev, status } : null);
      }
      toast.success("Order status updated");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update status");
    }
  };

  const handleDelete = async (orderId: string) => {
    if (confirm("Are you sure you want to delete this order? This cannot be undone.")) {
      try {
        await adminDeleteOrder(orderId);
        refreshOrders();
        if (selectedOrder?._id === orderId) {
          setSelectedOrder(null);
        }
        toast.success("Order deleted");
      } catch (err) {
        console.error(err);
        toast.error("Failed to delete order");
      }
    }
  };

  const handleRefund = async (orderId: string) => {
    if (confirm("Are you sure you want to refund this order via Stripe? This action cannot be undone.")) {
      try {
        const updatedOrder = await adminRefundOrder(orderId);
        refreshOrders();
        if (selectedOrder?._id === orderId) {
          setSelectedOrder(updatedOrder);
        }
        toast.success("Refund submitted. The order updates when Stripe confirms it.");
      } catch (err: any) {
        console.error(err);
        toast.error(err.message || "Failed to refund order");
      }
    }
  };

  const handlePrintAddressLabel = (order: any) => {
    if (typeof window === "undefined") return;
    const printWindow = window.open("", "_blank", "width=600,height=550");
    if (!printWindow) {
      toast.error("Please allow popups to print address labels");
      return;
    }
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Mailing Label - ${order.orderNumber}</title>
          <style>
            @page {
              size: auto;
              margin: 10mm;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
              margin: 20px;
              color: #111;
              background: #fff;
            }
            .label-box {
              max-width: 420px;
              border: 3px solid #1C75BC;
              border-radius: 12px;
              padding: 24px;
              box-sizing: border-box;
            }
            .header {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 2px solid #1C75BC;
              padding-bottom: 12px;
              margin-bottom: 16px;
            }
            .title {
              font-size: 18px;
              font-weight: 900;
              color: #1C75BC;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .badge {
              font-size: 11px;
              font-weight: 800;
              background: #f0f7fc;
              color: #1C75BC;
              border: 1px solid #c9e2f5;
              padding: 4px 8px;
              border-radius: 6px;
              text-transform: uppercase;
            }
            .to-section {
              margin-bottom: 20px;
            }
            .to-label {
              font-size: 11px;
              font-weight: 800;
              color: #888;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              margin-bottom: 4px;
            }
            .to-name {
              font-size: 20px;
              font-weight: 800;
              color: #111;
              margin-bottom: 6px;
            }
            .to-address {
              font-size: 15px;
              line-height: 1.45;
              font-weight: 600;
              color: #222;
            }
            .to-phone {
              font-size: 13px;
              color: #444;
              margin-top: 8px;
              font-weight: 600;
            }
            .meta {
              border-top: 1px dashed #ccc;
              padding-top: 12px;
              font-size: 11px;
              color: #666;
              display: flex;
              justify-content: space-between;
            }
            .from-section {
              margin-top: 16px;
              border-top: 2px solid #eee;
              padding-top: 12px;
              font-size: 11px;
              color: #666;
              line-height: 1.4;
            }
            @media print {
              body { margin: 0; }
              .label-box { border: 2px solid #000; width: 100%; max-width: none; }
            }
          </style>
        </head>
        <body>
          <div class="label-box">
            <div class="header">
              <span class="title">AUSTRALIA POST</span>
              <span class="badge">SYDNEY METRO</span>
            </div>
            <div class="to-section">
              <div class="to-label">DELIVER TO:</div>
              <div class="to-name">${order.customerName || ""}</div>
              <div class="to-address">
                ${order.shippingAddress?.street || ""}<br/>
                ${order.shippingAddress?.city || ""}, ${order.shippingAddress?.state || ""} ${order.shippingAddress?.zipCode || ""}<br/>
                ${order.shippingAddress?.country || "AUSTRALIA"}
              </div>
              <div class="to-phone">Ph: ${order.phone || "N/A"}</div>
            </div>
            <div class="meta">
              <span><strong>Order:</strong> ${order.orderNumber}</span>
              <span><strong>Items:</strong> ${(order.items || []).reduce((sum: number, it: any) => sum + (it.quantity || 0), 0)} copies</span>
            </div>
            <div class="from-section">
              <strong>FROM:</strong> Sydney Funeral Printing<br/>
              Shop hours: Monday to Friday 9:30am to 5:00pm
            </div>
          </div>
          <script>
            window.onload = function() {
              window.focus();
              window.print();
            };
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleViewDesign = async (order: any, item: any) => {
    if (typeof window !== "undefined") {
      try {
        const loadToast = toast.loading("Loading design into editor...");
        const designData = await getUserDesign(item.designId);
        toast.dismiss(loadToast);

        if (!designData) {
          toast.error("Design data not found");
          return;
        }

        // If design is an uploaded PDF, open the PDF preview & download modal
        if (designData.isPdfUpload && designData.pdfUrl) {
          setPreviewingPdf({
            url: normalizeUploadUrl(designData.pdfUrl),
            title: designData.title || item.title,
            category: designData.category || item.category,
            pageCount: designData.pageCount || item.pageCount,
          });
          return;
        }

        // Set the design in localStorage
        localStorage.setItem("admin_editor_design", JSON.stringify(designData.pages || []));
        // Store the active editing order ID & design ID
        localStorage.setItem("admin_editing_order_id", order._id);
        localStorage.setItem("admin_editing_order_number", order.orderNumber);
        localStorage.setItem("admin_editing_design_id", item.designId);

        // Pass bleed and unit settings so the editor loads them correctly
        localStorage.setItem("admin_editor_bleed", (designData.bleed || 5).toString());
        localStorage.setItem("admin_editor_unit", "mm");
        localStorage.setItem("admin_editor_show_bleed_guides", "true");

        // Redirect to admin editor
        router.push(`/admin/admin-editor-v2?userDesignId=${item.designId}`);
      } catch (err) {
        toast.dismiss();
        console.error("Failed to load design", err);
        toast.error("Failed to open design in editor");
      }
    }
  };

  const handleViewArtwork = (order: any) => {
    if (order.items?.length === 1) handleViewDesign(order, order.items[0]);
    else setChoosingArtwork(order);
  };

  /** Saves a print PDF for each design not downloaded yet, or all of them again if none are left. */
  const handleDownloadArtwork = async (order: any) => {
    if (downloadingOrderId) return;
    setDownloadingOrderId(order._id);
    const waiting = order.items.filter((item: any) => !item.artworkDownloadedAt);
    try {
      for (const item of waiting.length ? waiting : order.items) {
        try {
          const name = `${order.orderNumber} - ${item.title} - ${item.quantity} copies`.replace(/[\\/:*?"<>|]+/g, " ");
          await downloadDesignPdf(await getUserDesign(item.designId), name);
        } catch (err) {
          console.error("Failed to download artwork", err);
          toast.error(`Could not download ${item.title}. ${err instanceof Error ? err.message : ""}`, { duration: 8000 });
          continue;
        }
        const updated = await adminMarkArtworkDownloaded(order._id, item.designId);
        setOrders((current) => current.map((o) => (o._id === updated._id ? updated : o)));
        toast.success(`${item.title} downloaded`);
      }
    } catch (err) {
      console.error(err);
      toast.error("The file was saved, but the button could not be turned green. Please try again.");
    } finally {
      setDownloadingOrderId(null);
    }
  };

  const handleTogglePrintingStatus = async (orderId: string, designId: string, currentStatus: string) => {
    try {
      const nextStatus = currentStatus === "Done" ? "Pending" : "Done";
      await adminTogglePrintingStatus(orderId, designId, nextStatus);
      refreshOrders();
      if (selectedOrder?._id === orderId) {
        setSelectedOrder((prev: any) => {
          if (!prev) return null;
          const updatedItems = prev.items.map((i: any) =>
            i.designId === designId ? { ...i, printingStatus: nextStatus } : i
          );
          return { ...prev, items: updatedItems };
        });
      }
      toast.success(`Printing status set to ${nextStatus}`);
    } catch (err) {
      console.error(err);
      toast.error("Failed to update printing status");
    }
  };

  // Filter & Search Logic
  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.customerName.toLowerCase().includes(search.toLowerCase()) ||
      order.email.toLowerCase().includes(search.toLowerCase()) ||
      order.orderNumber.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter !== PRINT_TAB || isReadyToPrint(order);

    return matchesSearch && matchesStatus;
  });

  const tabs = [
    { name: ARTWORK_TAB, count: artwork?.entries.length },
    { name: PRINT_TAB, count: orders.filter(isReadyToPrint).length },
    { name: ALL_TAB, count: orders.length },
  ];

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

  const getStatusBadgeClass = (status: 'Pending' | 'Processing' | 'Dispatched' | 'Cancelled' | 'Refunded') => {
    switch (status) {
      case "Pending":
        return "bg-amber-50 text-amber-700 border border-amber-200 shadow-sm";
      case "Processing":
        return "bg-blue-50 text-blue-700 border border-blue-200 shadow-sm";
      case "Dispatched":
        return "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm";
      case "Cancelled":
        return "bg-rose-50 text-rose-700 border border-rose-200 shadow-sm";
      case "Refunded":
        return "bg-purple-50 text-purple-700 border border-purple-200 shadow-sm";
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

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        {/* Tabs */}
        <div className="flex gap-1.5 bg-slate-100/80 p-1 rounded-xl w-full md:w-auto overflow-x-auto">
          {tabs.map(({ name: tab, count }) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-5 py-2.5 rounded-lg whitespace-nowrap text-[13px] font-bold tracking-wide uppercase transition-all ${
                statusFilter === tab
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
              }`}
            >
              {tab}
              {count !== undefined && (
                <span className="ml-2 inline-block min-w-6 px-2 py-0.5 rounded-full bg-[#1C75BC] text-white text-center tracking-normal">
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>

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
      </div>

      {statusFilter === ARTWORK_TAB ? (
        <ArtworkInProgressPanel data={artwork} error={artworkError} search={search} />
      ) : (
      /* Orders Table Card */
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Job No</th>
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
                  <tr key={order._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-black text-slate-800 text-xs whitespace-nowrap">
                      {order.orderNumber}
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-500">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 text-xs">{order.customerName}</span>
                        <span className="text-[10px] font-semibold text-slate-400 mt-0.5">{order.email}</span>
                        {order.deliveryOption === 'post' ? (
                          <span className="inline-flex items-center gap-1 w-fit mt-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-blue-50 text-[#1C75BC] border border-blue-200">
                            📮 Post ($20)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 w-fit mt-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            🏪 Pick-up
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1 max-h-[100px] overflow-y-auto">
                        {order.items?.map((item: any, idx: number) => (
                          <span key={idx} className="font-bold text-slate-800 text-xs block">
                            {item.title} <span className="text-[10px] text-slate-400 font-medium">({item.quantity} copies &middot; {item.category}{item.pageCount ? ` · ${item.pageCount} Pages` : ''})</span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-black text-[#1C75BC]">
                      ${(order.totalPrice || 0).toFixed(2)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {order.status === "Refunded" ? (
                          <span className={`text-[10px] font-bold px-2.5 py-1.5 rounded-lg border uppercase ${getStatusBadgeClass(order.status)}`}>
                            Refunded
                          </span>
                        ) : (
                          <select
                            value={order.status}
                            onChange={(e) => handleStatusChange(order._id, e.target.value as any)}
                            className={`text-[10px] font-bold px-2.5 py-1.5 rounded-lg border outline-none cursor-pointer uppercase ${getStatusBadgeClass(order.status)}`}
                          >
                            <option value="Pending">Pending</option>
                            <option value="Processing">Processing</option>
                            <option value="Dispatched">Dispatched</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-1">
                        {(() => {
                          const downloaded = order.items?.length > 0 && order.items.every((item: any) => item.artworkDownloadedAt);
                          const label = downloaded ? "Artwork downloaded. Click to download again" : "Artwork ready to download";
                          const Icon = downloadingOrderId === order._id ? IconLoader2 : IconDownload;
                          return (
                            <button
                              onClick={() => handleDownloadArtwork(order)}
                              disabled={!!downloadingOrderId}
                              className={`p-2 text-white rounded-lg transition-colors disabled:opacity-60 ${downloaded ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
                              title={label}
                              aria-label={label}
                            >
                              <Icon className={`w-5 h-5 ${downloadingOrderId === order._id ? "animate-spin" : ""}`} />
                            </button>
                          );
                        })()}
                        {order.deliveryOption === 'post' && (
                          <button
                            onClick={() => handlePrintAddressLabel(order)}
                            className="p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Print Address Label"
                          >
                            <IconPrinter className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleViewArtwork(order)}
                          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                          title="View or change artwork"
                          aria-label="View or change artwork"
                        >
                          <IconEye className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Customer details"
                          aria-label="Customer details"
                        >
                          <IconUser className="w-5 h-5" />
                        </button>
                        {order.status === 'Pending' && (
                          <button
                            onClick={() => handleRefund(order._id)}
                            className="p-2 text-purple-500 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors"
                            title="Refund Order"
                          >
                            <IconReceiptRefund className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(order._id)}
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
                    {statusFilter === PRINT_TAB && !search ? "Nothing waiting to be printed." : "No orders found matching criteria."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-100 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900 uppercase">
                  Job Details: {selectedOrder.orderNumber}
                </h3>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-1">
                  Placed on {formatDate(selectedOrder.createdAt || selectedOrder.date)}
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

              {/* Delivery Details */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Delivery Details</h4>
                  {selectedOrder.deliveryOption === 'post' && (
                    <button
                      onClick={() => handlePrintAddressLabel(selectedOrder)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1C75BC] hover:bg-[#155a8f] text-white text-[10px] font-bold uppercase rounded-lg transition-all shadow-sm active:scale-95"
                    >
                      <IconPrinter className="w-3.5 h-3.5" />
                      <span>Print Label</span>
                    </button>
                  )}
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Method:</span>
                    {selectedOrder.deliveryOption === 'post' ? (
                      <span className="text-xs font-bold text-[#1C75BC] bg-blue-100/70 px-2.5 py-0.5 rounded-full">
                        📮 Australia Post ($20.00 Flat Rate)
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-100/70 px-2.5 py-0.5 rounded-full">
                        🏪 Shop Pick-up (Free)
                      </span>
                    )}
                  </div>
                  {selectedOrder.deliveryOption === 'post' ? (
                    <div className="pt-2 border-t border-slate-200/60 text-xs text-slate-700 space-y-0.5">
                      <div className="font-bold text-slate-500 text-[10px] uppercase">Mailing Address:</div>
                      <div className="font-bold text-slate-900">{selectedOrder.customerName}</div>
                      <div>{selectedOrder.shippingAddress?.street}</div>
                      <div>{selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state} {selectedOrder.shippingAddress?.zipCode}</div>
                      <div>{selectedOrder.shippingAddress?.country || 'Australia'}</div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-200/60 text-xs text-slate-600">
                      Customer will pick up at shop: Sydney Funeral Printing (Monday &ndash; Friday 9:30am &ndash; 5:00pm).
                    </div>
                  )}
                </div>
              </div>

              {/* Product details */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ordered Designs</h4>
                <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                  {selectedOrder.items?.map((item: any, idx: number) => (
                    <div key={idx} className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 text-xs">{item.title}</span>
                        <span className="text-[10px] font-semibold text-slate-400 mt-0.5">
                          {item.quantity} copies &middot; {item.category}{item.pageCount ? ` · ${item.pageCount} Pages` : ''} &middot; (${(item.price * item.quantity).toFixed(2)})
                        </span>
                        <div className="flex items-center gap-1.5 mt-2">
                          <span className="text-[9px] font-bold uppercase text-slate-400">Print Status:</span>
                          <button
                            onClick={() => handleTogglePrintingStatus(selectedOrder._id, item.designId, item.printingStatus)}
                            className={`px-2 py-0.5 text-[9px] font-black uppercase rounded transition-all active:scale-95 ${
                              item.printingStatus === "Done"
                                ? "bg-green-100 text-green-700 border border-green-200"
                                : "bg-amber-100 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {item.printingStatus || "Pending"}
                          </button>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          handleViewDesign(selectedOrder, item);
                        }}
                        className="self-start sm:self-center flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-[9px] font-bold uppercase transition-all shadow-sm active:scale-95"
                      >
                        <IconBrush className="w-3 h-3" />
                        <span>View / Edit</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-between items-center gap-3">
              {selectedOrder.deliveryOption === 'post' ? (
                <Button
                  onClick={() => handlePrintAddressLabel(selectedOrder)}
                  className="bg-[#1C75BC] hover:bg-[#155a8f] text-white text-xs font-bold uppercase tracking-wider rounded-xl py-5 flex items-center gap-2 shadow-sm"
                >
                  <IconPrinter className="w-4 h-4" />
                  <span>Print Address Label</span>
                </Button>
              ) : <div />}
              <Button
                variant="outline"
                onClick={() => setSelectedOrder(null)}
                className="text-xs font-bold uppercase tracking-wider rounded-xl py-5 border-slate-200"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Which design to open, for jobs with more than one */}
      <Dialog open={!!choosingArtwork} onOpenChange={(open) => !open && setChoosingArtwork(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Which artwork would you like to see?</DialogTitle>
            <DialogDescription>Job {choosingArtwork?.orderNumber}, {choosingArtwork?.customerName}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {choosingArtwork?.items?.map((item: any) => (
              <button
                key={item.designId}
                onClick={() => {
                  const order = choosingArtwork;
                  setChoosingArtwork(null);
                  handleViewDesign(order, item);
                }}
                className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-[#1C75BC] hover:bg-blue-50 transition-colors"
              >
                <span className="block text-sm font-bold text-slate-900">{item.title}</span>
                <span className="block text-xs text-slate-500">{item.quantity} copies, {item.category}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* PDF Artwork Preview & Download Modal */}
      <PdfPreviewModal
        isOpen={!!previewingPdf}
        onClose={() => setPreviewingPdf(null)}
        pdfUrl={previewingPdf?.url}
        title={previewingPdf?.title}
        category={previewingPdf?.category}
        pageCount={previewingPdf?.pageCount}
      />
    </div>
  );
}
