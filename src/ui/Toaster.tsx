import { Toast } from '@base-ui/react/toast'

const manager = Toast.createToastManager()
const ID = 'message'

/** A short message above the tabs. A new one replaces the old one, so they never pile up. */
export function say(message: string, undo?: (() => void) | null) {
  manager.add({
    id: ID,
    title: message,
    actionProps: undo
      ? {
          children: 'تراجع',
          onClick: () => {
            undo()
            manager.close(ID)
          },
        }
      : undefined,
  })
}

export const hush = () => manager.close(ID)

function Messages() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} swipeDirection={['up', 'down', 'left', 'right']} className="toast">
      <Toast.Content className="flex min-h-12 items-center justify-between gap-2 ps-4 pe-1">
        <Toast.Title className="py-3 text-sm" />
        {toast.actionProps && <Toast.Action className="min-h-11 shrink-0 px-3 text-base font-semibold" />}
      </Toast.Content>
    </Toast.Root>
  ))
}

export function Toaster() {
  return (
    <Toast.Provider toastManager={manager} limit={1}>
      <Toast.Portal>
        <Toast.Viewport className="toast-viewport">
          <Messages />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}
