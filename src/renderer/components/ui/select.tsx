import * as React from 'react';
import { cn } from '@renderer/lib/utils';

const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<'select'>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex min-h-[58px] w-full rounded-[18px] border border-border bg-[#fcfaf6]/90 px-4 text-sm text-foreground outline-none transition focus-visible:ring-4 focus-visible:ring-[var(--ring)]',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export { Select };
