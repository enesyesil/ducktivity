import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@renderer/lib/utils';

const badgeVariants = cva(
  'inline-flex min-h-[30px] items-center rounded-full px-3 text-[13px] font-medium',
  {
    variants: {
      variant: {
        default: 'bg-secondary text-secondary-foreground',
        positive: 'bg-positive text-positive-foreground',
        warning: 'bg-warning text-warning-foreground',
        outline: 'border border-border bg-white/85 text-muted-foreground'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
);

function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>) {
  return (
    <div
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge };
