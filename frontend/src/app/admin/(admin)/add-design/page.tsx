"use client";

import { categoriesData } from "../../../../../public/categoriesData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

export default function AddDesignPage() {
  return (
    <div className="p-6 space-y-6 w-full">
        <div className="space-y-6">
          <h1 className="text-3xl font-bold tracking-tight">Select a Category</h1>
          <p className="text-muted-foreground">
            Choose a category to manage its design templates.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {categoriesData.map((category) => (
              <Link 
                href={`/admin/add-design/${category.id}`}
                key={category.id} 
                className="block group"
              >
                <Card className="cursor-pointer hover:shadow-lg transition-shadow overflow-hidden">
                    <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img 
                            src={category.image} 
                            alt={category.imageAlt}
                            className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300"
                        />
                    </div>
                    <CardHeader className="p-4">
                      <CardTitle className="text-lg">{category.name}</CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0 text-sm text-muted-foreground line-clamp-2">
                        {category.description}
                    </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
    </div>
  );
}
