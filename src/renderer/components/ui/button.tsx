import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@renderer/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[16px] text-sm font-medium transition-all outline-none disabled:pointer-events-none disabled:opacity-[0.86] focus-visible:ring-4 focus-visible:ring-[var(--ring)] active:translate-y-0',
  {
    variants: {
      variant: {
        default:
          'min-h-[52px] !border !border-[#8f552b] !bg-[#9e6235] px-5 !text-[#fffdfa] shadow-[0_16px_34px_rgba(125,76,38,0.28)] hover:-translate-y-0.5 hover:brightness-[1.04] disabled:!border-[#c7a07d] disabled:!bg-[#d7bb9e] disabled:!text-[#fff8f0] disabled:shadow-[0_8px_18px_rgba(125,76,38,0.12)]',
        secondary:
          'min-h-[52px] !border !border-[#cdb99a] !bg-[#fff9f0] px-5 !text-[#2b241d] shadow-[0_8px_20px_rgba(48,41,32,0.06)] hover:-translate-y-0.5 hover:!border-[#bea784] hover:!bg-[#fff6e7] disabled:!border-[#dfd2c1] disabled:!bg-[#f5eee4] disabled:!text-[#8b8072]',
        ghost:
          'min-h-10 !border !border-[#d4c4ae] !bg-[#f4ecdf] px-3 !text-[#4e463c] shadow-[0_4px_12px_rgba(48,41,32,0.04)] hover:!border-[#c3b095] hover:!bg-[#fbf4e8] hover:!text-foreground disabled:!border-[#e2d8ca] disabled:!bg-[#f4eee6] disabled:!text-[#8f8678]',
        accent:
          'min-h-[52px] !border !border-[#c68424] !bg-[#df9a32] px-6 !text-[#4b2d0f] shadow-[0_18px_32px_rgba(191,125,27,0.26)] hover:-translate-y-0.5 hover:brightness-[1.03] disabled:!border-[#d8b179] disabled:!bg-[#e5c28b] disabled:!text-[#765739]'
      },
      size: {
        default: '',
        sm: 'min-h-10 px-4 text-xs',
        icon: 'size-10 rounded-full p-0'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = 'Button';

export { Button };
