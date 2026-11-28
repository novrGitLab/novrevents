export function LocalInboxLink({ enabled }: { enabled?: boolean }) {
  if (!enabled) return null
  return (
    <p className="text-muted-foreground mt-2 text-sm">
      Local preview emails arrive in the{' '}
      <a
        className="text-primary font-medium underline"
        href="http://127.0.0.1:18025"
        target="_blank"
        rel="noreferrer"
      >
        test inbox
      </a>
      .
    </p>
  )
}
