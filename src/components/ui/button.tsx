import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/** Evéra buttons are always pills. Uppercase Jost, wide tracking. */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border font-sans text-[12px] font-normal tracking-[0.2em] whitespace-nowrap uppercase transition-[background-color,color,border-color,transform] duration-300 outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "border-transparent bg-espresso text-ivory hover:bg-[#3d342f]",
        outline: "border-espresso bg-transparent text-espresso hover:bg-espresso hover:text-ivory",
        soft: "border-transparent bg-blush text-espresso hover:bg-[#e1cbbf]",
        light: "border-transparent bg-ivory text-espresso hover:bg-cream",
        ghost: "border-transparent text-espresso hover:bg-mist",
        destructive: "border-transparent bg-destructive text-white hover:bg-destructive/90",
        link: "border-transparent h-auto rounded-none px-0 tracking-[0.2em] text-espresso underline decoration-gold underline-offset-[6px] hover:text-taupe",
      },
      size: {
        default: "h-12 px-7",
        sm: "h-10 px-5 text-[11px]",
        lg: "h-14 px-9",
        icon: "size-11 px-0 tracking-normal",
        "icon-sm": "size-9 px-0 tracking-normal",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({ className, variant, size, ...props }: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
