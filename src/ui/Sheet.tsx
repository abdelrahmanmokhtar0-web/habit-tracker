import { Drawer } from '@base-ui/react/drawer'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

interface SheetProps {
  open: boolean
  onClose: () => void
  /** After it has slid away, when it is safe to drop its contents. */
  onClosed?: () => void
  title: ReactNode
  /** Replaces the close button. */
  action?: ReactNode
  children: ReactNode
}

/** A panel from the bottom of the screen. Closes by swiping down, tapping outside, or its button. */
export function Sheet({ open, onClose, onClosed, title, action, children }: SheetProps) {
  return (
    <Drawer.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      onOpenChangeComplete={(next) => {
        if (!next) onClosed?.()
      }}
    >
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop className="sheet-backdrop" />
          <Drawer.Viewport className="sheet-viewport">
            <Drawer.Popup className="sheet">
              <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-line" />
              <header className="flex shrink-0 items-center justify-between gap-2 ps-5 pe-2 pt-1 pb-2">
                <Drawer.Title className="text-lg font-semibold">{title}</Drawer.Title>
                {action ?? (
                  <Drawer.Close
                    aria-label="إغلاق"
                    className="grid size-11 shrink-0 place-items-center rounded-control text-ink-2"
                  >
                    <X size={22} />
                  </Drawer.Close>
                )}
              </header>
              <Drawer.Content className="min-h-0 flex-1 touch-auto overflow-y-auto overscroll-contain px-5 pb-6">
                {children}
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.VirtualKeyboardProvider>
    </Drawer.Root>
  )
}
