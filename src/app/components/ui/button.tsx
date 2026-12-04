import * as React from "react";
import { cn } from "../../../lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon" | "header";
}

const variants = {
  default: "bg-primary text-primary-foreground hover:bg-primary-hover sap:font-bold",
  destructive: "bg-destructive text-destructive-foreground hover:bg-danger-strong",
  outline: "border border-border bg-card hover:bg-muted text-foreground sap:border-[var(--sap-button-border)] sap:text-primary sap:font-semibold sap:hover:bg-[#eaecee]",
  secondary: "bg-secondary text-secondary-foreground hover:bg-primary-border",
  ghost: "hover:bg-muted text-foreground sap:text-primary sap:font-semibold",
  link: "text-primary underline-offset-4 hover:underline",
};

const sizes = {
  default: "h-10 px-4 py-2",
  sm: "h-9 rounded-md px-3",
  lg: "h-11 rounded-md px-8",
  icon: "h-10 w-10",
  /** Page-header actions: compact on desktop, a little taller on touch screens */
  header: "h-9 gap-1.5 rounded-lg px-3 text-[13px] sm:h-8 [&_svg]:size-3.5",
};

/** Class names for a button look, for elements that are not a <Button> (links, calendar days). */
function buttonVariants({
  variant = "default",
  size = "default",
  className,
}: { variant?: NonNullable<ButtonProps["variant"]>; size?: NonNullable<ButtonProps["size"]>; className?: string } = {}) {
  return cn(
    "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className
  );
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => (
    <button className={buttonVariants({ variant, size, className })} ref={ref} {...props} />
  )
);
Button.displayName = "Button";

export { Button, buttonVariants };
