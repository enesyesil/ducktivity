import * as React from 'react';
import { cn } from '@renderer/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'flex min-h-[58px] w-full rounded-[18px] border border-border bg-[#fcfaf6]/90 px-4 text-sm text-foreground outline-none transition placeholder:text-[#9b958a] focus-visible:ring-4 focus-visible:ring-[var(--ring)]',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export { Input };
