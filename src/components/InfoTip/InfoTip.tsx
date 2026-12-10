'use client';

import * as Popover from '@radix-ui/react-popover';
import { MdInfoOutline } from 'react-icons/md';

export const InfoTip = ({ content }: { content: string }) => (
  <span className="whitespace-nowrap">
    &#8288;
    <Popover.Root>
      <Popover.Trigger
        aria-label={content}
        onClick={(event) => event.stopPropagation()}
        className="ml-1.5 inline-flex align-[-3px] text-subtle transition-colors hover:text-foreground data-[state=open]:text-foreground"
      >
        <MdInfoOutline size={16} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={content}
          side="top"
          sideOffset={6}
          collisionPadding={12}
          className="PopoverContent z-[100] max-w-[280px] rounded-md border border-gray-500/50 bg-background-darker px-3 py-2 font-figtree font-medium text-foreground text-xs leading-relaxed shadow-md"
        >
          {content}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  </span>
);
