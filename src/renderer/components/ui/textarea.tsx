import * as React from 'react';
import { cn } from '@renderer/lib/utils';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<'textarea'>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[160px] w-full rounded-[20px] border border-border bg-[#fcfaf6]/90 px-5 py-4 text-sm leading-7 text-foreground outline-none transition placeholder:text-[#9b958a] focus-visible:ring-4 focus-visible:ring-[var(--ring)]',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export { Textarea };
