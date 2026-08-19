"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { IconPlus, IconArrowLeft, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { fetchCategories, Category } from "@/lib/categories-store";
import { getTemplateIndex, deleteTemplate } from "@/lib/template-storage";

interface Template {
  id: string;
  title: string;
  thumbnailUrl?: string;
}

export default function CategoryTemplatesPage() {
  const params = useParams();
  const router = useRouter();
  const categoryId = params.categoryId as string;

  const [categories, setCategories] = useState<Category[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPages, setSelectedPages] = useState<string>("");

  useEffect(() => {
    const loadCategories = async () => {
      const data = await fetchCategories();
      setCategories(data);
    };
    loadCategories();
  }, []);

  useEffect(() => {
    const loadTemplates = async () => {
      setIsLoading(true);
      const data = await getTemplateIndex(categoryId);
      setTemplates(data);
      setIsLoading(false);
    };
    loadTemplates();
  }, [categoryId]);

  const selectedCategoryData = categories.find((c) => c.id === categoryId);

  const handleBack = () => {
    router.push("/admin/add-design");
  };

  const handleDelete = async (e: React.MouseEvent, templateId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this template? This cannot be undone.")) {
      await deleteTemplate(templateId);
      setTemplates(templates.filter((t) => t.id !== templateId));
    }
  };

  return (
    <div className="p-6 space-y-6 w-full">
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" onClick={handleBack}>
                    <IconArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">{selectedCategoryData?.name || "Loading..."} Templates</h1>
                    <p className="text-muted-foreground">
                        Manage design templates for {selectedCategoryData?.name || ""}.
                    </p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                    {selectedCategoryData?.fields?.find(f => f.key === 'pages' || f.key === 'page') && (
                      <select 
                        className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                        id="admin-pages-select"
                        value={selectedPages}
                        onChange={(e) => setSelectedPages(e.target.value)}
                      >
                        <option value="">Default Pages</option>
                        {selectedCategoryData.fields.find(f => f.key === 'pages' || f.key === 'page')?.values.map(v => (
                          <option key={v} value={v}>{v} Pages</option>
                        ))}
                      </select>
                    )}
                    <Button asChild>
                        <Link id="add-template-link" href={`/admin/admin-editor-v2?category=${encodeURIComponent(selectedCategoryData?.name || '')}&categoryId=${categoryId}${selectedPages ? `&pages=${selectedPages}` : ''}`}>
                            <IconPlus className="mr-2 h-4 w-4" /> Add Template
                        </Link>
                    </Button>
                </div>
            </div>

            {isLoading ? (
               <div className="flex justify-center p-12"><div className="w-8 h-8 border-4 border-[#1C75BC] border-t-transparent rounded-full animate-spin"></div></div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {templates.length > 0 ? (
                    templates.map((template) => (
                        <Link
                            href={`/admin/admin-editor-v2?designId=${template.id}&category=${encodeURIComponent(selectedCategoryData?.name || '')}&categoryId=${categoryId}`}
                            key={template.id}
                            className="relative group overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm hover:shadow-md transition-all block"
                        >
                            <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button 
                                    variant="destructive" 
                                    size="icon" 
                                    className="h-8 w-8"
                                    onClick={(e) => handleDelete(e, template.id)}
                                >
                                    <IconTrash className="h-4 w-4" />
                                </Button>
                            </div>
                            <div className="aspect-[3/4] w-full overflow-hidden bg-slate-100 flex items-center justify-center">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                {template.thumbnailUrl ? (
                                <img
                                    src={template.thumbnailUrl}
                                    alt={template.title}
                                    className="w-full h-full object-contain transition-transform group-hover:scale-105"
                                />
                                ) : (
                                  <div className="text-slate-400 font-medium">No Preview</div>
                                )}
                            </div>
                            <div className="p-3">
                                <p className="text-sm font-medium truncate">{template.title}</p>
                            </div>
                        </Link>
                    ))
                ) : (
                    <div className="col-span-full flex flex-col items-center justify-center h-64 text-muted-foreground border-2 border-dashed rounded-lg">
                        <p>No templates found for this category.</p>
                        <Button variant="link" asChild>
                            <Link href={`/admin/admin-editor-v2?category=${encodeURIComponent(selectedCategoryData?.name || '')}&categoryId=${categoryId}${selectedPages ? `&pages=${selectedPages}` : ''}`}>Add your first template</Link>
                        </Button>
                    </div>
                )}
            </div>
            )}
        </div>
    </div>
  );
}
