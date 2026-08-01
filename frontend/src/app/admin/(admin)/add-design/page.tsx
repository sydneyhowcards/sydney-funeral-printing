"use client";

import { useEffect, useState } from "react";
import { fetchCategories, Category } from "@/lib/categories-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

export default function AddDesignPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      const data = await fetchCategories();
      setCategories(data);
      setIsLoading(false);
    };
    loadData();
  }, []);

  return (
    <div className="p-6 space-y-6 w-full">
        <div className="space-y-6">
          <h1 className="text-3xl font-bold tracking-tight">Select a Category</h1>
          <p className="text-muted-foreground">
            Choose a category to manage its design templates.
          </p>
          
          {isLoading ? (
             <div className="flex justify-center p-12"><div className="w-8 h-8 border-4 border-[#1C75BC] border-t-transparent rounded-full animate-spin"></div></div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {categories.map((category) => (
              <Link 
                href={`/admin/add-design/${category.id}`}
                key={category.id} 
                className="block group"
              >
                <Card className="cursor-pointer hover:shadow-lg transition-shadow overflow-hidden h-full flex flex-col">
                    <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img 
                            src={category.image} 
                            alt={category.imageAlt}
                            className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300"
                        />
                    </div>
                    <CardHeader className="p-4 flex-none">
                      <CardTitle className="text-lg">{category.name}</CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0 text-sm text-muted-foreground line-clamp-2 flex-grow">
                        {category.description}
                    </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          )}
        </div>
    </div>
  );
}
