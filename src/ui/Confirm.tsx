import { AlertDialog } from '@base-ui/react/alert-dialog'
import type { ReactNode } from 'react'
import { Button } from './Button.tsx'

interface ConfirmProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  action: string
  danger?: boolean
  onConfirm: () => void
}

/** Only for what replaces or deletes data. Everything else happens at once and can be undone. */
export function Confirm({ open, onClose, title, children, action, danger, onConfirm }: ConfirmProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="dialog-backdrop" />
        <AlertDialog.Popup className="dialog">
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description render={<div />} className="mt-2 text-base text-ink-2">
            {children}
          </AlertDialog.Description>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Button look={danger ? 'danger' : 'solid'} onClick={onConfirm}>
              {action}
            </Button>
            <AlertDialog.Close render={<Button />}>إلغاء</AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
