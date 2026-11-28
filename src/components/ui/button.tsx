import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Кнопка из библиотеки aliakseych/components (shadcn button), адаптированная под киоск:
 * размеры рассчитаны на палец на экране 1080×1920 (логические 720×1280, 1 px ≈ 0.5 мм на 27–32″).
 *   sm  56 px ≈ 28 мм — второстепенные действия
 *   md  72 px ≈ 36 мм — обычные действия
 *   lg  88 px ≈ 44 мм — главное действие экрана
 */
const buttonVariants = cva(
  "press inline-flex shrink-0 select-none items-center justify-center gap-3 whitespace-nowrap rounded-full font-bold outline-none transition-[background-color,color,box-shadow,opacity,transform] duration-200 focus-visible:ring-4 focus-visible:ring-gold/40 disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.15em]",
  {
    variants: {
      variant: {
        default: "bg-gold text-cocoa shadow-[0_16px_36px_-18px_rgba(156,122,64,0.9)]",
        dark: "bg-cocoa text-cream",
        secondary: "bg-cream-2 text-cocoa-2",
        outline: "bg-paper text-cocoa shadow-[inset_0_0_0_2px_var(--line)]",
        ghost: "text-cocoa-2 hover:bg-cocoa/5",
        destructive: "bg-berry text-white",
        link: "rounded-none text-gold-deep underline underline-offset-4",
      },
      size: {
        sm: "h-14 px-6 text-[18px]",
        md: "h-[72px] px-8 text-[21px]",
        lg: "h-[88px] px-10 text-[24px] font-extrabold",
        icon: "size-16 text-[22px]",
        "icon-sm": "size-14 text-[20px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "md",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-tap
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
