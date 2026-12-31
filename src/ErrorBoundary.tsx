import { Component, type ReactNode } from 'react'

/** The last resort: says plainly that the data is still there, and offers another try. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError = () => ({ failed: true })

  override render() {
    return this.state.failed ? <Failure /> : this.props.children
  }
}

export function Failure() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-app content-center gap-4 px-5">
      <h1 className="text-lg font-semibold">التطبيق ما فتحش زي ما المفروض</h1>
      <p className="text-base text-ink-2">بياناتك لسه على الجهاز. جرّب تفتحه تاني، ولو اتكررت اقفل التطبيق خالص وافتحه.</p>
      <button
        type="button"
        onClick={() => location.reload()}
        className="min-h-12 rounded-control bg-ink px-4 font-medium text-on-ink"
      >
        افتح تاني
      </button>
    </main>
  )
}
