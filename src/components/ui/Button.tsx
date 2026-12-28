import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] font-medium transition-colors duration-150 ease-out cursor-pointer disabled:pointer-events-none disabled:opacity-45 select-none',
  {
    variants: {
      variant: {
        default: 'bg-surface text-text-primary border border-border-strong hover:bg-well',
        primary: 'bg-accent text-surface border border-accent hover:opacity-90',
        ghost:
          'bg-transparent text-text-muted border border-transparent hover:bg-well hover:text-text-primary',
        danger: 'bg-surface text-error border border-error hover:bg-well',
      },
      size: {
        sm: 'min-h-[44px] px-3 text-xs',
        md: 'min-h-[44px] px-4 text-sm',
        icon: 'min-h-[44px] min-w-[44px] p-0 text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'sm',
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
