'use client'

import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { CodeExplorer } from '@/components/CodeExplorer'

export function RepoDrawer({ open, onOpenChange, repository }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent 
        side="right" 
        className="dark w-full border-l border-border p-0 text-foreground sm:max-w-2xl lg:max-w-4xl"
      >
        <div className="flex h-full flex-col bg-card">
          {/* Header */}
          <SheetHeader className="flex-shrink-0 border-b border-border bg-background py-3.5 pl-5 pr-14 text-left">
            <SheetTitle className="text-[15px] font-semibold">
              Repository Canvas
            </SheetTitle>
          </SheetHeader>

          {/* Content */}
          <div className="flex-1 min-h-0">
            <CodeExplorer
              repository={repository}
              onClose={() => onOpenChange(false)}
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
