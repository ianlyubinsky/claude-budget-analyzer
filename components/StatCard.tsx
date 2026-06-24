type Props = {
  label: string
  value: string
  sub?: string
  loading?: boolean
  highlight?: 'danger' | 'warning'
}

export default function StatCard({ label, value, sub, loading, highlight }: Props) {
  return (
    <div
      className="rounded p-4 flex flex-col gap-1"
      style={{
        background: 'var(--color-surface)',
        border: `1px solid ${highlight === 'danger' ? 'var(--color-danger)' : 'var(--color-border)'}`,
      }}
    >
      <span className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--color-muted)' }}>
        {label}
      </span>
      {loading ? (
        <div className="h-7 w-24 animate-pulse rounded" style={{ background: 'var(--color-border)' }} />
      ) : (
        <span
          className="text-xl font-semibold num"
          style={{ color: highlight === 'danger' ? 'var(--color-danger)' : 'var(--color-text)' }}
        >
          {value}
        </span>
      )}
      {sub && (
        <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
          {sub}
        </span>
      )}
    </div>
  )
}
