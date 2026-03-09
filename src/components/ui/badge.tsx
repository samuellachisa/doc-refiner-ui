import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center rounded px-2 py-0.5 text-xs font-medium text-white", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground",
      secondary: "bg-slate-500",
      destructive: "bg-red-500",
      outline: "border border-border bg-transparent text-foreground",
      ready: "bg-emerald-600 dark:bg-emerald-500",
      processing: "bg-amber-600 dark:bg-amber-500",
      failed: "bg-red-600 dark:bg-red-500",
      pending: "bg-slate-600 dark:bg-slate-500",
    },
  },
  defaultVariants: { variant: "default" },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
