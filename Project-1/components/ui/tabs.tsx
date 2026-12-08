"use client";

import * as React from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "@/lib/utils";

export interface TabsProps extends Omit<React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root>, "onValueChange"> {
  value?: string;
  onValueChange?: (value: string) => void;
}

export function Tabs({ value, onValueChange, className, children, ...props }: TabsProps) {
  return (
    <TabsPrimitive.Root
      value={value}
      onValueChange={(val) => onValueChange?.(String(val))}
      className={cn("flex flex-col gap-3", className)}
      {...props}
    >
      {children}
    </TabsPrimitive.Root>
  );
}

export const TabsList = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/50 p-1 text-muted-foreground",
      className
    )}
    {...props}
  />
));
TabsList.displayName = "TabsList";

export const TabsTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Tab>
>(({ className, children, ...props }, ref) => (
  <TabsPrimitive.Tab
    ref={ref}
    className={cn(
      "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow,border-color] cursor-pointer",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
      "disabled:pointer-events-none disabled:opacity-50",
      "data-[selected]:bg-card data-[selected]:text-foreground data-[selected]:shadow-surface data-[selected]:font-semibold data-[selected]:border data-[selected]:border-border/60",
      "text-muted-foreground hover:text-foreground hover:bg-background/40 border border-transparent",
      className
    )}
    {...props}
  >
    {children}
  </TabsPrimitive.Tab>
));
TabsTrigger.displayName = "TabsTrigger";

export const TabsContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Panel>
>(({ className, children, ...props }, ref) => (
  <TabsPrimitive.Panel
    ref={ref}
    className={cn("mk-fade-in focus-visible:outline-none", className)}
    {...props}
  >
    {children}
  </TabsPrimitive.Panel>
));
TabsContent.displayName = "TabsContent";
