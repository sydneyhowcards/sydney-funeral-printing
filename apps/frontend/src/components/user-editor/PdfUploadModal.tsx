"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Upload,
  FileText,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  ShoppingCart,
  Loader2,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { buildLoginRedirectUrl, getCurrentBrowserUrl } from "@/lib/auth-redirect";
import { toast } from "react-hot-toast";
import { fetchCategories, fetchSingleCategory } from "@/lib/categories-store";
import { categoriesData } from "@/lib/categoriesData";
import { getCategoryConfig, getCategoryConfigAsync, type CategoryEditorConfig } from "@/lib/category-config";
import { uploadMedia } from "@/lib/media-client";
import { saveUserDesign } from "@/lib/user-designs-api";
import { addToCart } from "@/lib/cart-api";
import { getPdfPageCount, generatePdfThumbnailBlob } from "@/lib/pdf-helpers";

interface PdfUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  categoryId?: string;
  categoryName?: string;
}

const PDF_SETUP_FEE = 30; // $30 AUD flat fee for PDF uploads

export function PdfUploadModal({
  isOpen,
  onClose,
  categoryId = "cat-003",
  categoryName: initialCategoryName,
}: PdfUploadModalProps) {
  const router = useRouter();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [categoryName, setCategoryName] = useState(initialCategoryName || "Custom Printing");
  const [pricingData, setPricingData] = useState<any>(null);
  const [categoryConfig, setCategoryConfig] = useState<CategoryEditorConfig | null>(() => getCategoryConfig(categoryId));
  const [quantityOptions, setQuantityOptions] = useState<string[]>(["50", "100", "200", "500", "1000"]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [qty, setQty] = useState("100");
  const [pages, setPages] = useState("2");
  const [detectedPageCount, setDetectedPageCount] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatusText, setSubmitStatusText] = useState("");
  const [dragActive, setDragActive] = useState(false);

  const isBooklet = categoryId === "cat-001" || categoryName.toLowerCase().includes("booklet");
  const isFolded = categoryId === "cat-002" || categoryName.toLowerCase().includes("folded");

  // Load category details and pricing
  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      try {
        const [categories, singleCat, asyncConfig] = await Promise.all([
          fetchCategories(),
          categoryId ? fetchSingleCategory(categoryId) : Promise.resolve(null),
          getCategoryConfigAsync(categoryId),
        ]);

        if (asyncConfig) {
          setCategoryConfig(asyncConfig);
        }

        const resolvedCat = singleCat || categories.find((c) => c.id === categoryId);
        if (resolvedCat?.name) {
          setCategoryName(resolvedCat.name);
        }

        const qtyField = resolvedCat?.fields?.find(
          (f) => f.key === "quantity" || f.key === "qty",
        );
        if (qtyField?.values?.length) {
          setQuantityOptions(qtyField.values);
          if (!qtyField.values.includes(qty)) {
            setQty(qtyField.values[0]);
          }
        }

        // Direct pricing matrix from populated single category (MongoDB Pricing document)
        let resolvedPrices: any = (singleCat?.pricing && typeof singleCat.pricing === "object")
          ? (singleCat.pricing as any).prices
          : undefined;

        // If not populated from API, check categoriesData fallback
        if (!resolvedPrices || Object.keys(resolvedPrices).length === 0) {
          const fallbackCat = categoriesData.find((c) => c.id === categoryId) ||
            (categoryId === "cat-174" || (categoryName || "").toLowerCase().includes("booklet") ? categoriesData.find((c) => c.id === "cat-001") :
             categoryId === "cat-916" || (categoryName || "").toLowerCase().includes("folded") ? categoriesData.find((c) => c.id === "cat-002") :
             categoryId === "cat-357" || (categoryName || "").toLowerCase().includes("flat") ? categoriesData.find((c) => c.id === "cat-003") :
             categoryId === "cat-375" || (categoryName || "").toLowerCase().includes("bookmark") ? categoriesData.find((c) => c.id === "cat-004") : undefined);
          resolvedPrices = fallbackCat?.pricing?.prices;
        }

        setPricingData(resolvedPrices || null);

        // Default page count based on category
        if (isBooklet) {
          setPages("8");
        } else if (isFolded) {
          setPages("4");
        } else {
          setPages("2");
        }
      } catch (err) {
        console.error("Failed to load category pricing:", err);
      }
    };

    loadData();
  }, [isOpen, categoryId, isBooklet, isFolded]);

  // Clean up blob URL on unmount or file change
  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  // Calculate pricing
  const calculatePrice = (currentQty: string, currentPages: string) => {
    let base = 0;

    // 1. Try resolving from loaded pricingData
    if (pricingData) {
      if (isBooklet) {
        const pageRow = pricingData[currentPages];
        if (pageRow && typeof pageRow === "object") {
          base = Number(pageRow[currentQty]) || 0;
        } else if (pricingData[currentQty] && typeof pricingData[currentQty] === "object") {
          base = Number(pricingData[currentQty][currentPages]) || 0;
        }
      } else {
        base = Number(pricingData[currentQty]) || 0;
      }
    }

    // 2. If base is still 0, fall back to categoriesData definition
    if (base === 0) {
      const catKey = (categoryName || "").toLowerCase();
      const fallbackCat = categoriesData.find((c) => c.id === categoryId) ||
        (isBooklet || catKey.includes("booklet") ? categoriesData.find((c) => c.id === "cat-001") :
         isFolded || catKey.includes("folded") ? categoriesData.find((c) => c.id === "cat-002") :
         catKey.includes("bookmark") ? categoriesData.find((c) => c.id === "cat-004") :
         categoriesData.find((c) => c.id === "cat-003"));

      if (fallbackCat?.pricing?.prices) {
        if (isBooklet || catKey.includes("booklet")) {
          const fbRow = (fallbackCat.pricing.prices as any)[currentPages];
          if (fbRow && typeof fbRow === "object") {
            base = Number(fbRow[currentQty]) || 0;
          }
        } else {
          base = Number((fallbackCat.pricing.prices as any)[currentQty]) || 0;
        }
      }
    }

    const total = base + PDF_SETUP_FEE;
    return { basePrice: base, fee: PDF_SETUP_FEE, total };
  };

  const { basePrice, fee, total: totalPrice } = calculatePrice(qty, pages);
  const unitPrice = parseInt(qty, 10) > 0 ? totalPrice / parseInt(qty, 10) : 0;

  const handleFileProcess = async (file: File) => {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please upload a PDF file (.pdf only)");
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      toast.error("File size exceeds 50MB limit");
      return;
    }

    if (blobUrl) URL.revokeObjectURL(blobUrl);

    const newBlobUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setBlobUrl(newBlobUrl);

    // Default title from filename
    const cleanName = file.name
      .replace(/\.pdf$/i, "")
      .replace(/[-_]+/g, " ")
      .trim();
    setTitle(cleanName || "Custom PDF Artwork");

    // Attempt to detect page count
    const detected = await getPdfPageCount(file);
    if (detected > 0) {
      setDetectedPageCount(detected);
      if (isBooklet) {
        // Round to nearest multiple of 4
        const validCounts = [4, 8, 12, 16, 20, 24, 28, 32];
        const match = validCounts.find((c) => c === detected);
        if (match) {
          setPages(match.toString());
        }
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileProcess(e.target.files[0]);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleOrder = async (isBuyNow = false) => {
    if (!selectedFile) {
      toast.error("Please upload your PDF file first");
      return;
    }

    if (!user) {
      toast.error("Please log in to place an order");
      router.push(buildLoginRedirectUrl(getCurrentBrowserUrl()));
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitStatusText("Uploading PDF artwork...");

      // 1. Upload original PDF
      const uploadedMedia = await uploadMedia(selectedFile);
      if (!uploadedMedia?.url) {
        throw new Error("Failed to upload PDF file");
      }

      setSubmitStatusText("Generating preview thumbnail...");

      // 2. Generate and upload thumbnail
      const numPages = parseInt(pages, 10) || 2;
      const thumbBlob = await generatePdfThumbnailBlob(title, categoryName, numPages);
      const thumbFile = new File([thumbBlob], `pdf-thumb-${Date.now()}.png`, { type: "image/png" });
      const uploadedThumb = await uploadMedia(thumbFile);
      const thumbnailUrl = uploadedThumb?.url || "";

      setSubmitStatusText("Saving design record...");

      // 3. Create dummy canvas pages matching pageCount for backend snapshot/pricing compatibility
      const resolvedConfig = categoryConfig || (await getCategoryConfigAsync(categoryId));
      const pageWidth = resolvedConfig?.canvasWidth || 419.5;
      const pageHeight = resolvedConfig?.canvasHeight || 595.3;

      const dummyPages = Array.from({ length: numPages }, (_, index) => ({
        id: index + 1,
        name: `Page ${index + 1}`,
        width: pageWidth,
        height: pageHeight,
        backgroundImage: null,
        hasContent: true,
        canvasData: { version: "5.3.0", objects: [] },
      }));

      // 4. Save UserDesign
      const designPayload = {
        title: title || selectedFile.name,
        category: categoryName,
        categoryId: categoryId,
        pageCount: numPages,
        pages: dummyPages,
        thumbnailUrl: thumbnailUrl,
        pdfUrl: uploadedMedia.url,
        pdfOriginalName: selectedFile.name,
        isPdfUpload: true,
      };

      const designResult = await saveUserDesign(designPayload);
      const designId = designResult?.data?._id;

      if (!designId) {
        throw new Error("Failed to save design record");
      }

      setSubmitStatusText("Adding to cart...");

      // 5. Add to Cart with unit price that includes $30 PDF setup fee
      const selectedQty = parseInt(qty, 10);
      await addToCart({
        designId: designId,
        quantity: selectedQty,
        price: unitPrice,
      });

      toast.success("PDF design added to cart!");
      onClose();

      if (isBuyNow) {
        router.push("/checkout?buyNow=true");
      } else {
        router.push("/cart");
      }
    } catch (err: any) {
      console.error("Error ordering PDF design:", err);
      toast.error(err.message || "Failed to order PDF design");
    } finally {
      setIsSubmitting(false);
      setSubmitStatusText("");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="bg-white w-full max-w-5xl max-h-[92vh] rounded-[32px] shadow-2xl flex flex-col overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#E8F1F8] text-[#1C75BC] flex items-center justify-center shrink-0 border border-blue-100">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight">
                  Upload Your Own PDF Design
                </h2>
                <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full border border-amber-200">
                  +$30 Setup Fee
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Category: <span className="font-bold text-slate-700">{categoryName}</span> • Print-ready PDF file
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          {!selectedFile ? (
            /* Upload Dropzone View */
            <div className="space-y-6">
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-3 border-dashed rounded-3xl p-10 md:p-14 text-center cursor-pointer transition-all ${
                  dragActive
                    ? "border-[#1C75BC] bg-blue-50/60 scale-[0.99]"
                    : "border-slate-200 hover:border-[#1C75BC]/60 hover:bg-slate-50/50"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="w-20 h-20 rounded-3xl bg-[#E8F1F8] text-[#1C75BC] flex items-center justify-center mx-auto mb-5 shadow-sm">
                  <FileText className="w-10 h-10" />
                </div>

                <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">
                  Drop your print-ready PDF here
                </h3>
                <p className="text-sm font-medium text-slate-500 mb-6 max-w-md mx-auto">
                  Upload your pre-designed PDF document. Up to 50MB file size supported.
                </p>

                <Button
                  type="button"
                  className="bg-[#1C75BC] hover:bg-[#165a8f] text-white font-bold px-8 py-6 rounded-2xl text-sm uppercase tracking-wider shadow-md hover:shadow-lg transition-all"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Select PDF File
                </Button>
              </div>

              {/* Category Specifications Notice Banner */}
              <div className="bg-[#E8F1F8]/70 border border-blue-200/60 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-[#1C75BC]" />
                    <span className="font-bold text-xs uppercase tracking-wider text-[#1C75BC]">
                      Artwork Specifications for {categoryName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {isBooklet
                      ? "Booklets must have a multiple of 4 pages (4, 8, 12, 16...) with page 1 as front cover and last page as back cover."
                      : isFolded
                      ? "Folded cards require 4 pages (Front, Inside Left, Inside Right, Back) at A5 size, or 2 spreads (Outside, Inside), with 5mm bleed and crop marks."
                      : "Provide a print-ready PDF with 1 page if single sided or 2 pages if double sided (Front & Back), with 5mm bleed and crop marks."}
                  </p>
                </div>
                <a
                  href="/artwork-specifications"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-xs font-bold text-[#1C75BC] hover:underline whitespace-nowrap"
                >
                  <span>View Specifications</span>
                  <ExternalLink className="w-3.5 h-3.5 ml-1" />
                </a>
              </div>
            </div>
          ) : (
            /* Configure & Preview View */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
              {/* Left Column: PDF Preview */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Document Preview
                  </span>
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      if (blobUrl) URL.revokeObjectURL(blobUrl);
                      setBlobUrl(null);
                    }}
                    className="text-xs font-bold text-[#1C75BC] hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Replace File
                  </button>
                </div>

                <div className="w-full h-[380px] sm:h-[450px] bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 shadow-inner relative flex flex-col">
                  {blobUrl ? (
                    <iframe
                      src={`${blobUrl}#toolbar=0&navpanes=0&scrollbar=1`}
                      title="Uploaded PDF Preview"
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      Loading preview...
                    </div>
                  )}
                </div>

                <div className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl flex items-center justify-between text-xs font-medium text-slate-600">
                  <div className="flex items-center gap-2 truncate pr-2">
                    <FileText className="w-4 h-4 text-red-500 shrink-0" />
                    <span className="truncate font-semibold">{selectedFile.name}</span>
                  </div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 shrink-0">
                    {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                    {detectedPageCount ? ` • ${detectedPageCount} pgs` : ""}
                  </span>
                </div>
              </div>

              {/* Right Column: Order Configuration */}
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Design Title
                  </label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="E.g. Jane Smith Memorial Program"
                    className="bg-white border-slate-200 font-bold text-sm h-11 rounded-xl"
                  />
                </div>

                {/* Page Count (Only adjustable for Booklets) */}
                {isBooklet ? (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Booklet Pages
                      </label>
                      <span className="text-[10px] text-slate-400">Multiples of 4</span>
                    </div>
                    <Select value={pages} onValueChange={setPages}>
                      <SelectTrigger className="bg-white border-[#1C75BC]/20 font-bold text-xs h-11 rounded-xl">
                        <SelectValue placeholder="Pages" />
                      </SelectTrigger>
                      <SelectContent className="bg-white rounded-xl">
                        {["4", "8", "12", "16", "20", "24", "28", "32"].map((p) => (
                          <SelectItem key={p} value={p} className="font-bold text-xs">
                            {p} Pages
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Print Format
                    </span>
                    <span className="text-xs font-black text-slate-800">
                      {isFolded ? "4 Pages (Folded)" : "2 Pages (Front & Back)"}
                    </span>
                  </div>
                )}

                {/* Quantity Selection */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Print Quantity
                  </label>
                  <Select value={qty} onValueChange={setQty}>
                    <SelectTrigger className="bg-white border-[#1C75BC]/20 font-bold text-xs h-11 rounded-xl">
                      <SelectValue placeholder="Quantity" />
                    </SelectTrigger>
                    <SelectContent className="bg-white rounded-xl">
                      {quantityOptions.map((q) => (
                        <SelectItem key={q} value={q} className="font-bold text-xs">
                          {q} Copies
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Pricing Breakdown Card */}
                <div className="bg-gradient-to-br from-blue-50/60 to-white border border-[#1C75BC]/20 p-5 rounded-2xl space-y-3">
                  <div className="flex justify-between items-center text-xs text-slate-600">
                    <span>Base Printing ({qty} copies)</span>
                    <span className="font-bold text-slate-800">${basePrice.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-slate-600">
                    <span className="flex items-center gap-1.5 text-amber-800 font-semibold">
                      <span>PDF Prepress Setup Fee</span>
                    </span>
                    <span className="font-bold text-amber-800">+${fee.toFixed(2)}</span>
                  </div>
                  <div className="border-t border-[#1C75BC]/15 pt-3 flex justify-between items-baseline">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Total Price (INCL GST)
                      </span>
                      <p className="text-[10px] text-slate-400 font-medium">
                        ${unitPrice.toFixed(2)} per copy
                      </p>
                    </div>
                    <span className="text-3xl font-black text-[#1C75BC]">
                      ${totalPrice.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Non-editable Warning */}
                <p className="text-[11px] text-slate-400 leading-relaxed font-medium">
                  <strong>Notice:</strong> Your uploaded PDF artwork is sent directly to print and cannot be modified inside the online canvas editor.
                </p>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button
                    type="button"
                    onClick={() => handleOrder(false)}
                    disabled={isSubmitting}
                    className="flex-1 bg-white hover:bg-slate-50 text-[#1C75BC] border-2 border-[#1C75BC] font-black text-xs uppercase tracking-wider py-6 rounded-xl shadow-sm transition-all"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <ShoppingCart className="w-4 h-4 mr-2" />
                    )}
                    Add to Cart
                  </Button>

                  <Button
                    type="button"
                    onClick={() => handleOrder(true)}
                    disabled={isSubmitting}
                    className="flex-1 bg-[#1C75BC] hover:bg-[#165a8f] text-white font-black text-xs uppercase tracking-wider py-6 rounded-xl shadow-lg hover:shadow-xl transition-all"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {submitStatusText || "Processing..."}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        Order Now
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
