/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { fetchCategories, fetchSingleCategory, createCategory, updateCategory, deleteCategory, Category } from "@/lib/categories-store";
import { uploadMedia } from "@/lib/media-client";
import { normalizeUploadUrl } from "@/lib/image-url";
import { toast } from "react-hot-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { IconEdit, IconTrash, IconPlus, IconX } from "@tabler/icons-react";

interface CategoryField {
  id: string;
  name: string;
  key: string;
  type: string;
  values: string[];
  required: boolean;
}

// Helper to generate Cartesian product of arrays
const cartesian = (...a: any[][]): any[][] => {
  if (a.length === 0) return [];
  if (a.length === 1) return a[0].map((item) => [item]);
  return a.reduce((acc, curr) =>
    acc.flatMap((d) => curr.map((e) => [d, e].flat()))
  );
};

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [currentCategory, setCurrentCategory] = useState<Partial<Category>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [viewMode, setViewMode] = useState<"visual" | "table">("visual");

  const [isLoading, setIsLoading] = useState(true);

  // Protect the 4 original system seed categories only
  const CORE_CATEGORY_IDS = ["cat-001", "cat-002", "cat-003", "cat-004"];

  const isFixedCategory = (category: Category | Partial<Category> | null | undefined): boolean => {
    if (!category) return false;
    return !!category.id && CORE_CATEGORY_IDS.includes(category.id);
  };

  const loadData = async () => {
    setIsLoading(true);
    const data = await fetchCategories();
    setCategories(data);
    setIsLoading(false);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleDelete = async (id: string) => {
    const category = categories.find(c => c.id === id);
    if (isFixedCategory(category)) {
      toast.error("This is a core category and cannot be deleted.");
      return;
    }
    if (confirm("Are you sure you want to delete this category?")) {
      const success = await deleteCategory(id);
      if (success) {
        setCategories(categories.filter((cat) => cat.id !== id));
        toast.success("Category deleted.");
      } else {
        toast.error("Failed to delete category.");
      }
    }
  };

  const handleEdit = async (category: Category) => {
    setCurrentCategory(JSON.parse(JSON.stringify(category))); // Deep copy
    setIsEditing(true);
    setIsDialogOpen(true);

    const fullCat = await fetchSingleCategory(category.id);
    if (fullCat) {
      setCurrentCategory(JSON.parse(JSON.stringify(fullCat)));
    }
  };

  const handleAdd = () => {
    setCurrentCategory({
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      name: "",
      description: "",
      longDescription: "",
      features: [""],
      specifications: { title: "", details: "" },
      fields: [
        {
          id: `f-${crypto.randomUUID().slice(0, 8)}`,
          name: "Quantity",
          key: "quantity",
          type: "select",
          values: ["50", "100", "200", "500", "1000"],
          required: true,
        }
      ],
      pricing: { type: "table", prices: {} },
      slug: "",
      editorConfig: {
        canvasWidth: 595.3,
        canvasHeight: 841.9,
        initialPageCount: 4,
        canAddPages: true,
        canDeletePages: true,
        minPages: 2,
      },
      position: 0,
    });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (!currentCategory.name) {
        toast.error("Please enter a category name.");
        return;
      }
      
      const slug = currentCategory.slug || currentCategory.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      
      const categoryToSave = {
        ...currentCategory,
        slug,
      } as Category;

      let success = false;
      if (isEditing) {
        success = await updateCategory(categoryToSave.id, categoryToSave);
      } else {
        success = await createCategory(categoryToSave);
      }

      if (success) {
        await loadData();
        setIsDialogOpen(false);
        toast.success(isEditing ? "Category updated." : "Category created.");
      } else {
        toast.error("Failed to save category via API.");
      }
    } catch {
      toast.error("Error saving category.");
    }
  };

  const addFeature = () => {
    const features = currentCategory.features || [];
    setCurrentCategory({ ...currentCategory, features: [...features, ""] });
  };

  const updateFeature = (index: number, value: string) => {
    const features = [...(currentCategory.features || [])];
    features[index] = value;
    setCurrentCategory({ ...currentCategory, features });
  };

  const removeFeature = (index: number) => {
    const features = [...(currentCategory.features || [])];
    features.splice(index, 1);
    setCurrentCategory({ ...currentCategory, features });
  };

  const addField = () => {
    const fields = currentCategory.fields || [];
    setCurrentCategory({
      ...currentCategory,
      fields: [
        ...fields,
        {
          id: `f-${Math.floor(Math.random() * 1000)}`,
          name: "",
          key: "",
          type: "select",
          values: [],
          required: false,
        },
      ],
    });
  };

  const updateField = (index: number, field: CategoryField) => {
    const fields = [...(currentCategory.fields || [])];
    fields[index] = field;
    setCurrentCategory({ ...currentCategory, fields });
  };

  const removeField = (index: number) => {
    const fields = [...(currentCategory.fields || [])];
    fields.splice(index, 1);
    setCurrentCategory({ ...currentCategory, fields });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const media = await uploadMedia(file);
        setCurrentCategory({ ...currentCategory, image: normalizeUploadUrl(media.url) });
        toast.success("Image uploaded successfully");
      } catch (error) {
        console.error(error);
        toast.error("Failed to upload image");
      }
    }
  };

  const handleMultipleImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      try {
        const promises = Array.from(files).map((file) => uploadMedia(file));
        const uploadedMedias = await Promise.all(promises);
        const newImages = uploadedMedias.map(media => normalizeUploadUrl(media.url));
        const existingImages = currentCategory.images || [];
        setCurrentCategory({ ...currentCategory, images: [...existingImages, ...newImages] });
        toast.success("Images uploaded successfully");
      } catch (error) {
        console.error(error);
        toast.error("Failed to upload images");
      }
    }
  };

  const removeAdditionalImage = (index: number) => {
    const existingImages = [...(currentCategory.images || [])];
    existingImages.splice(index, 1);
    setCurrentCategory({ ...currentCategory, images: existingImages });
  };

  const generatePricingTemplate = () => {
    const newPricing = {
      type: "table",
      prices: {},
    };
    setCurrentCategory({ ...currentCategory, pricing: newPricing });
  };

  return (
    <div className="p-6 space-y-6 w-full max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-5 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#1C75BC]">Category Manager</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Edit visual categories, descriptions, specifications, custom options, and pricing layouts.
          </p>
        </div>
        <div className="flex items-center gap-3 self-stretch sm:self-auto justify-between sm:justify-start">
          <div className="flex bg-[#E8F1F8] p-1 rounded-xl border border-blue-200">
            <button
              onClick={() => setViewMode("visual")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                viewMode === "visual"
                  ? "bg-white text-[#1C75BC] shadow-sm"
                  : "text-gray-500 hover:text-[#1C75BC]"
              }`}
            >
              Visual Preview
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                viewMode === "table"
                  ? "bg-white text-[#1C75BC] shadow-sm"
                  : "text-gray-500 hover:text-[#1C75BC]"
              }`}
            >
              Data Table
            </button>
          </div>
          <Button
            onClick={handleAdd}
            className="bg-gradient-to-r from-[#4A86E8] to-[#1C75BC] hover:from-[#3b6dc2] hover:to-[#155a8f] text-white font-bold rounded-xl shadow-md flex items-center gap-1.5"
          >
            <IconPlus className="h-4 w-4" /> Add Category
          </Button>
        </div>
      </div>

      {viewMode === "visual" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
          {categories.map((category) => (
            <div key={category.id} className="flex flex-col items-center group relative bg-white/60 p-4 rounded-2xl border border-white/80 shadow-lg hover:shadow-xl transition-all duration-300">
              <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#1C75BC]/20 shadow-md group-hover:shadow-blue-500/20 group-hover:border-[#1C75BC]/40 transition-all duration-500 bg-white">
                {category.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={category.image}
                    alt={category.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                ) : (
                  <div className="w-full h-full bg-blue-50 flex items-center justify-center text-blue-300 font-medium text-xs">
                    No Image Set
                  </div>
                )}
                <div className="absolute bottom-0 left-0 right-0 bg-[#0070c0]/95 backdrop-blur-sm text-white py-3 shadow-inner text-center text-xs font-bold tracking-wide">
                  {category.name}
                  {isFixedCategory(category) && (
                    <span className="ml-2 bg-amber-500 text-white px-1.5 py-0.5 rounded text-[9px] uppercase tracking-widest align-middle shadow-sm">CORE</span>
                  )}
                </div>
                
                {/* Overlay actions on hover */}
                <div className="absolute inset-0 bg-blue-950/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-2 backdrop-blur-[2px]">
                  <Button
                    size="sm"
                    className="bg-[#1C75BC] hover:bg-[#155a8f] text-white font-bold rounded-lg shadow-lg flex items-center gap-1.5"
                    onClick={() => handleEdit(category)}
                  >
                    <IconEdit className="h-3.5 w-3.5" /> Edit
                  </Button>
                  {!isFixedCategory(category) && (
                    <Button
                      size="sm"
                      variant="destructive"
                      className="font-bold rounded-lg shadow-lg flex items-center gap-1.5"
                      onClick={() => handleDelete(category.id)}
                    >
                      <IconTrash className="h-3.5 w-3.5" /> Delete
                    </Button>
                  )}
                </div>
              </div>
              <div className="mt-4 text-center w-full">
                <p className="text-xs font-bold text-[#1C75BC] truncate px-2 mb-1">
                  {category.specifications?.title || "No specs title"}
                </p>
                <p className="text-[11px] text-gray-500 line-clamp-2 px-2 h-8 leading-tight">
                  {category.description || "No description provided."}
                </p>
              </div>
            </div>
          ))}
          
          {/* Add Category placeholder card */}
          <div 
            onClick={handleAdd}
            className="flex flex-col items-center justify-center aspect-[4/3] w-full rounded-xl border-2 border-dashed border-blue-200 hover:border-[#1C75BC] bg-white/20 hover:bg-white/40 cursor-pointer transition-all duration-300 shadow-sm group p-4"
          >
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <IconPlus className="h-5 w-5 text-[#1C75BC]" />
            </div>
            <span className="text-xs font-bold text-[#1C75BC]">Add Category</span>
            <span className="text-[10px] text-gray-400 mt-1">Setup card layout & price table</span>
          </div>
        </div>
      ) : (
        <div className="border rounded-2xl overflow-hidden bg-white shadow-md">
          <Table>
            <TableHeader className="bg-blue-50/50">
              <TableRow>
                <TableHead className="w-20 font-bold text-[#1C75BC]">Image</TableHead>
                <TableHead className="w-20 font-bold text-[#1C75BC]">Position</TableHead>
                <TableHead className="font-bold text-[#1C75BC]">Name</TableHead>
                <TableHead className="font-bold text-[#1C75BC]">Slug / Route</TableHead>
                <TableHead className="font-bold text-[#1C75BC]">Description</TableHead>
                <TableHead className="text-right font-bold text-[#1C75BC]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => (
                <TableRow key={category.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <div className="relative w-12 h-12 rounded-md overflow-hidden border bg-white">
                      {category.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={category.image}
                          alt={category.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-blue-50 flex items-center justify-center text-blue-300 text-[10px]">
                          Empty
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-semibold text-gray-800">{category.position ?? 0}</TableCell>
                  <TableCell className="font-semibold text-gray-800">
                    {category.name}
                    {isFixedCategory(category) && (
                      <span className="ml-2 bg-amber-100 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider align-middle">CORE</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-gray-500 font-mono">{category.slug || "n/a"}</TableCell>
                  <TableCell className="max-w-md truncate text-gray-500 text-xs">
                    {category.description}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-gray-500 hover:text-[#1C75BC]"
                        onClick={() => handleEdit(category)}
                      >
                        <IconEdit className="h-4 w-4" />
                      </Button>
                      {!isFixedCategory(category) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-gray-500 hover:text-red-600"
                          onClick={() => handleDelete(category.id)}
                        >
                          <IconTrash className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-[95vw] lg:max-w-6xl max-h-[92vh] overflow-hidden flex flex-col p-6 rounded-2xl">
          <DialogHeader className="pb-4 border-b">
            <DialogTitle className="text-2xl font-bold text-[#1C75BC]">
              {isEditing ? `Edit Category: ${currentCategory.name || "Untitled"}` : "Create New Category"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Customize how this category renders visual previews, description details, specifications, card layouts, options, and prices.
            </DialogDescription>
            {isFixedCategory(currentCategory) && (
              <div className="mt-2 text-sm font-bold text-amber-600 bg-amber-50 p-2 rounded border border-amber-200">
                This is a core category. You can edit basic details and pricing, but Customer Input Fields are locked to ensure system logic remains intact.
              </div>
            )}
          </DialogHeader>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 py-4 overflow-y-auto flex-1 pr-2">
            {/* Form Fields Section */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-6">
              {/* Basic Details */}
              <div className="space-y-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <h3 className="text-sm font-bold text-[#1C75BC] uppercase tracking-wider border-b pb-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-3.5 bg-[#1C75BC] rounded-full inline-block"></span>
                  Basic Details
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2 col-span-2">
                    <Label htmlFor="edit-name" className="text-xs font-bold text-gray-700">Category Name</Label>
                    <Input
                      id="edit-name"
                      placeholder="e.g. A5 Booklets"
                      value={currentCategory.name || ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          name: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-slug" className="text-xs font-bold text-gray-700">Routing Key / Slug</Label>
                    <Input
                      id="edit-slug"
                      placeholder="e.g. booklets"
                      value={currentCategory.slug || ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          slug: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-id" className="text-xs font-bold text-gray-700">Category ID</Label>
                    <Input
                      id="edit-id"
                      disabled
                      value={currentCategory.id || ""}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-position" className="text-xs font-bold text-gray-700">Position (Order)</Label>
                    <Input
                      id="edit-position"
                      type="number"
                      placeholder="e.g. 1"
                      value={currentCategory.position ?? 0}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          position: parseInt(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label htmlFor="edit-description" className="text-xs font-bold text-gray-700">Short Description</Label>
                    <Textarea
                      id="edit-description"
                      rows={2}
                      placeholder="Simple teaser displayed below the category title"
                      value={currentCategory.description || ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          description: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label htmlFor="edit-paper">Print stock / paper description</Label>
                    <Input id="edit-paper" maxLength={500} placeholder="e.g. Printed on 350gsm card and laminated" value={currentCategory.paperDescription ?? ""} onChange={e => setCurrentCategory({ ...currentCategory, paperDescription: e.target.value })} />
                    <p className="text-xs text-gray-500">Shown with product specifications. Leave blank to hide.</p>
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label htmlFor="edit-long" className="text-xs font-bold text-gray-700">Detailed Long Description</Label>
                    <Textarea
                      id="edit-long"
                      rows={3}
                      placeholder="Comprehensive overview displayed on the details pricing page"
                      value={currentCategory.longDescription || ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          longDescription: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              {currentCategory.paperDescription && <p className="text-sm text-[#1C75BC]">Print stock preview: {currentCategory.paperDescription}</p>}
              {/* Layout Visualizer Settings */}
              <div className="space-y-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <h3 className="text-sm font-bold text-[#1C75BC] uppercase tracking-wider border-b pb-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-3.5 bg-[#1C75BC] rounded-full inline-block"></span>
                  Visual & Cover Settings
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2 col-span-2">
                    <Label htmlFor="edit-image" className="text-xs font-bold text-gray-700">Cover Image</Label>
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      {currentCategory.image ? (
                        <div className="relative w-24 h-16 rounded-lg overflow-hidden border bg-white flex-shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={currentCategory.image}
                            alt="cover"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-24 h-16 rounded-lg border bg-gray-100 text-gray-400 text-[10px] flex items-center justify-center flex-shrink-0 font-medium">
                          No Cover Image
                        </div>
                      )}
                      <div className="flex-1 w-full space-y-1">
                        <Input
                          id="edit-image"
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="cursor-pointer text-xs"
                        />
                        <p className="text-[10px] text-muted-foreground">
                          Upload high-resolution landscape images (4:3 ratio matches best)
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2 col-span-2 mt-4">
                    <Label htmlFor="edit-images" className="text-xs font-bold text-gray-700">Additional Images</Label>
                    <div className="flex flex-col gap-4">
                      <div className="flex-1 w-full space-y-1">
                        <Input
                          id="edit-images"
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleMultipleImagesUpload}
                          className="cursor-pointer text-xs"
                        />
                        <p className="text-[10px] text-muted-foreground">
                          Upload multiple images to be displayed in the product gallery.
                        </p>
                      </div>
                      
                      {(currentCategory.images && currentCategory.images.length > 0) && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {currentCategory.images.map((img, idx) => (
                            <div key={idx} className="relative w-24 h-16 rounded-lg overflow-hidden border bg-white flex-shrink-0 group">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={img} alt={`additional-${idx}`} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="text-white hover:text-red-400 hover:bg-black/20"
                                  onClick={() => removeAdditionalImage(idx)}
                                >
                                  <IconX className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Specifications */}
              <div className="space-y-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <h3 className="text-sm font-bold text-[#1C75BC] uppercase tracking-wider border-b pb-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-3.5 bg-[#1C75BC] rounded-full inline-block"></span>
                  Specifications
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-spec-title" className="text-xs font-bold text-gray-700">Dimensions Title</Label>
                    <Input
                      id="edit-spec-title"
                      placeholder="e.g. A5 Finished Size"
                      value={currentCategory.specifications?.title || ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          specifications: {
                            title: e.target.value,
                            details: currentCategory.specifications?.details || "",
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-spec-details" className="text-xs font-bold text-gray-700">Dimensions Detail</Label>
                    <Input
                      id="edit-spec-details"
                      placeholder="e.g. 148mm wide x 210mm high"
                      value={currentCategory.specifications?.details || ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          specifications: {
                            title: currentCategory.specifications?.title || "",
                            details: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Features List */}
              <div className="space-y-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <div className="flex justify-between items-center border-b pb-1.5">
                  <h3 className="text-sm font-bold text-[#1C75BC] uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-[#1C75BC] rounded-full inline-block"></span>
                    Highlights / Highlights List
                  </h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs border-[#1C75BC]/30 text-[#1C75BC] hover:bg-blue-50"
                    onClick={addFeature}
                  >
                    <IconPlus className="h-3 w-3 mr-1" /> Add Feature
                  </Button>
                </div>
                <div className="space-y-2">
                  {(currentCategory.features || []).map((feature, index) => (
                    <div key={index} className="flex gap-2 items-center">
                      <Input
                        value={feature}
                        onChange={(e) => updateFeature(index, e.target.value)}
                        placeholder="Feature details"
                        className="text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-gray-400 hover:text-red-600"
                        onClick={() => removeFeature(index)}
                      >
                        <IconX className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  {(currentCategory.features || []).length === 0 && (
                    <p className="text-[10px] text-gray-400 text-center py-2">No highlight features added.</p>
                  )}
                </div>
              </div>

              {/* Editor Config */}
              <div className="space-y-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <h3 className="text-sm font-bold text-[#1C75BC] uppercase tracking-wider border-b pb-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-3.5 bg-[#1C75BC] rounded-full inline-block"></span>
                  Editor Config
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-gray-700">Canvas Width (mm)</Label>
                    <Input
                      type="number"
                      placeholder="e.g. 148"
                      step="0.1"
                      value={currentCategory.editorConfig?.canvasWidth ? Math.round(currentCategory.editorConfig.canvasWidth / 2.8346456693 * 10) / 10 : ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          editorConfig: {
                            ...currentCategory.editorConfig,
                            canvasWidth: parseFloat(e.target.value) ? parseFloat(e.target.value) * 2.8346456693 : undefined,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-gray-700">Canvas Height (mm)</Label>
                    <Input
                      type="number"
                      placeholder="e.g. 210"
                      step="0.1"
                      value={currentCategory.editorConfig?.canvasHeight ? Math.round(currentCategory.editorConfig.canvasHeight / 2.8346456693 * 10) / 10 : ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          editorConfig: {
                            ...currentCategory.editorConfig,
                            canvasHeight: parseFloat(e.target.value) ? parseFloat(e.target.value) * 2.8346456693 : undefined,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-gray-700">Initial Page Count</Label>
                    <Input
                      type="number"
                      placeholder="e.g. 4"
                      value={currentCategory.editorConfig?.initialPageCount || ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          editorConfig: {
                            ...currentCategory.editorConfig,
                            initialPageCount: parseInt(e.target.value) || 0,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-gray-700">Min Pages</Label>
                    <Input
                      type="number"
                      placeholder="e.g. 2"
                      value={currentCategory.editorConfig?.minPages || ""}
                      onChange={(e) =>
                        setCurrentCategory({
                          ...currentCategory,
                          editorConfig: {
                            ...currentCategory.editorConfig,
                            minPages: parseInt(e.target.value) || 0,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2 flex flex-col justify-end pb-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={currentCategory.editorConfig?.canAddPages || false}
                        onChange={(e) =>
                          setCurrentCategory({
                            ...currentCategory,
                            editorConfig: {
                              ...currentCategory.editorConfig,
                              canAddPages: e.target.checked,
                            },
                          })
                        }
                        className="rounded border-gray-300 text-[#1C75BC] focus:ring-[#1C75BC]"
                      />
                      <span className="text-xs font-bold text-gray-700">Can Add Pages</span>
                    </label>
                  </div>
                  <div className="space-y-2 flex flex-col justify-end pb-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={currentCategory.editorConfig?.canDeletePages || false}
                        onChange={(e) =>
                          setCurrentCategory({
                            ...currentCategory,
                            editorConfig: {
                              ...currentCategory.editorConfig,
                              canDeletePages: e.target.checked,
                            },
                          })
                        }
                        className="rounded border-gray-300 text-[#1C75BC] focus:ring-[#1C75BC]"
                      />
                      <span className="text-xs font-bold text-gray-700">Can Delete Pages</span>
                    </label>
                  </div>
                </div>
              </div>

              </div>

              {/* Input Fields Selection */}
              <div className={isFixedCategory(currentCategory) ? "pointer-events-none opacity-50 space-y-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100" : "space-y-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100"}>
                <div className="flex justify-between items-center border-b pb-1.5">
                  <h3 className="text-sm font-bold text-[#1C75BC] uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-[#1C75BC] rounded-full inline-block"></span>
                    Customer Input Fields
                  </h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs border-[#1C75BC]/30 text-[#1C75BC] hover:bg-blue-50"
                    onClick={addField}
                  >
                    <IconPlus className="h-3 w-3 mr-1" /> Add Field
                  </Button>
                </div>
                <div className="space-y-3">
                  {(currentCategory.fields || []).map((field, index) => (
                    <div
                      key={index}
                      className="border bg-white p-3 rounded-lg space-y-3 relative shadow-sm border-blue-100"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute top-2 right-2 h-7 w-7 text-gray-400 hover:text-red-500"
                        onClick={() => removeField(index)}
                      >
                        <IconX className="h-4 w-4" />
                      </Button>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-gray-500">Field Label</Label>
                          <Input
                            className="h-8 text-xs"
                            value={field.name}
                            onChange={(e) => {
                              const name = e.target.value;
                              const key = name
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, "-")
                                .replace(/^-|-$/g, "");
                              updateField(index, {
                                ...field,
                                name,
                                key,
                              });
                            }}
                            placeholder="e.g. Quantity"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-gray-500">Validation</Label>
                          <div className="flex items-center space-x-2 h-8">
                            <Checkbox
                              id={`req-${index}`}
                              checked={field.required}
                              onCheckedChange={(checked) =>
                                updateField(index, {
                                  ...field,
                                  required: checked as boolean,
                                })
                              }
                            />
                            <label htmlFor={`req-${index}`} className="text-xs text-gray-600 font-medium">
                              Is Required
                            </label>
                          </div>
                        </div>
                        <div className="space-y-1 col-span-2">
                          <Label className="text-[10px] font-bold text-gray-500">Selectable Option Values (comma separated)</Label>
                          <Input
                            className="h-8 text-xs"
                            value={field.values.join(", ")}
                            onChange={(e) =>
                              updateField(index, {
                                ...field,
                                values: e.target.value
                                  .split(",")
                                  .map((v) => v.trim()),
                              })
                            }
                            placeholder="e.g. 50, 100, 200, 500"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  {(currentCategory.fields || []).length === 0 && (
                    <p className="text-[10px] text-gray-400 text-center py-2">No input fields added.</p>
                  )}
                </div>
              </div>

              {/* Pricing Matrix */}
              <div className="space-y-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <div className="flex justify-between items-center border-b pb-1.5">
                  <h3 className="text-sm font-bold text-[#1C75BC] uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-[#1C75BC] rounded-full inline-block"></span>
                    Pricing Values Matrix
                  </h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs border-[#1C75BC]/30 text-[#1C75BC] hover:bg-blue-50"
                    onClick={generatePricingTemplate}
                  >
                    Reset Grid Values
                  </Button>
                </div>

                {(() => {
                  const selectFields = (currentCategory.fields || []).filter(
                    (f) => f.type === "select"
                  );
                  const prices = currentCategory.pricing?.prices || {};

                  if (selectFields.length === 0) {
                    return (
                      <p className="text-xs text-muted-foreground border p-3 rounded-lg text-center bg-white">
                        Add Customer Input Fields above to display the pricing table values.
                      </p>
                    );
                  }

                  const fieldValues = selectFields.map((f) => f.values);
                  let combinations: any[][] = [];
                  try {
                    combinations = cartesian(...fieldValues);
                  } catch {
                    combinations = [];
                  }

                  const getDeepValue = (obj: any, path: string[]) => {
                    let current = obj;
                    for (let i = 0; i < path.length; i++) {
                      if (current === undefined || current === null)
                        return undefined;
                      current = current[path[i]];
                    }
                    return current;
                  };

                  const setDeepValue = (
                    obj: any,
                    path: string[],
                    value: number
                  ) => {
                    const newObj = JSON.parse(JSON.stringify(obj));
                    let current = newObj;
                    for (let i = 0; i < path.length - 1; i++) {
                      const key = path[i];
                      if (!current[key]) current[key] = {};
                      current = current[key];
                    }
                    current[path[path.length - 1]] = value;
                    return newObj;
                  };

                  return (
                    <div className="border bg-white rounded-lg overflow-x-auto shadow-inner">
                      <Table>
                        <TableHeader className="bg-slate-50">
                          <TableRow>
                            {selectFields.map((field) => (
                              <TableHead key={field.id} className="text-xs font-semibold text-gray-700 py-2">
                                {field.name}
                              </TableHead>
                            ))}
                            <TableHead className="w-[120px] text-xs font-semibold text-gray-700 py-2">
                              Price ($ AUD)
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {combinations.map((combo, idx) => (
                            <TableRow key={idx} className="hover:bg-slate-50/50">
                              {combo.map((val: string, valIdx: number) => (
                                <TableCell key={valIdx} className="text-xs text-gray-800 py-2">
                                  {val}
                                </TableCell>
                              ))}
                              <TableCell className="py-2">
                                <Input
                                  type="number"
                                  className="h-8 text-xs max-w-[100px]"
                                  value={getDeepValue(prices, combo) || 0}
                                  onChange={(e) => {
                                    const newVal = parseFloat(e.target.value) || 0;
                                    const newPrices = setDeepValue(
                                      prices,
                                      combo,
                                      newVal
                                    );
                                    setCurrentCategory({
                                      ...currentCategory,
                                      pricing: {
                                        ...currentCategory.pricing!,
                                        prices: newPrices,
                                        type: "table",
                                      },
                                    });
                                  }}
                                />
                              </TableCell>
                            </TableRow>
                          ))}
                          {combinations.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={selectFields.length + 1} className="text-center text-xs py-4 text-gray-400">
                                Enter valid selectable options to build combinations.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Visualizer Preview Column */}
            <div className="lg:col-span-5 flex flex-col justify-start items-center p-6 bg-[#E8F1F8]/30 rounded-2xl border border-blue-100/50 h-fit lg:sticky lg:top-0">
              <h3 className="text-xs font-extrabold text-[#1C75BC] mb-6 flex items-center gap-2 tracking-widest uppercase">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                Live Homepage Card Visualizer
              </h3>
              
              {/* Card display mockup matching homepage */}
              <div className="flex flex-col items-center w-full max-w-[320px] group select-none">
                <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border-2 border-[#1C75BC]/20 shadow-2xl shadow-blue-900/10 transition-all duration-500 bg-white transform hover:-translate-y-2">
                  {currentCategory.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={currentCategory.image}
                      alt={currentCategory.name || "Preview"}
                      className="w-full h-full object-cover transition-transform duration-75"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center text-blue-300 flex-col gap-1">
                      <IconPlus className="w-8 h-8 opacity-40 animate-pulse" />
                      <span className="text-[10px] font-semibold tracking-wider">NO IMAGE</span>
                    </div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-[#0070c0]/95 backdrop-blur-sm text-white py-3 shadow-inner text-center text-xs font-bold tracking-wide">
                    {currentCategory.name || "Untitled Category"}
                  </div>
                </div>
                <button
                  type="button"
                  disabled
                  className="mt-6 bg-gradient-to-r from-[#4A86E8] to-[#1C75BC] text-white rounded-full px-10 py-3.5 flex items-center gap-2 font-bold shadow-lg shadow-blue-500/20 opacity-80 text-xs tracking-wider"
                >
                  Explore
                </button>
              </div>

              <div className="mt-8 border-t border-blue-200/50 pt-6 w-full space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold text-[#1C75BC] tracking-wider block uppercase">Specs Preview</span>
                  <p className="text-xs font-bold text-gray-800">{currentCategory.specifications?.title || "No specs set"}</p>
                  <p className="text-[11px] text-gray-500">{currentCategory.specifications?.details || "No specification details set."}</p>
                </div>
                <div className="space-y-1 border-t border-blue-200/30 pt-3">
                  <span className="text-[10px] font-extrabold text-[#1C75BC] tracking-wider block uppercase">Description Preview</span>
                  <p className="text-[11px] text-gray-500 italic line-clamp-3 leading-relaxed">
                    &ldquo;{currentCategory.description || "Enter a category description to preview here."}&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
          
          <DialogFooter className="pt-4 border-t gap-2 sm:gap-0">
            <Button variant="outline" className="rounded-xl font-bold" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button className="bg-[#1C75BC] hover:bg-[#155a8f] text-white font-bold rounded-xl" onClick={handleSave}>
              Save Category changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
