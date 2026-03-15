export function formatTokens(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '0'
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1)}M`
  }
  if (n >= 1_000) {
    return `${(n / 1_000).toFixed(1)}K`
  }
  return String(Math.round(n))
}

export function formatTime(isoTimestamp: string): string {
  if (!isoTimestamp) return '-'
  const date = new Date(isoTimestamp)
  if (isNaN(date.getTime())) return '-'
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatCost(n: number): string {
  if (!Number.isFinite(n) || n === 0) return '$0.00'
  const abs = Math.abs(n)
  if (abs < 0.01) return `$${n.toFixed(4)}`
  if (abs < 0.1) return `$${n.toFixed(3)}`
  return `$${n.toFixed(2)}`
}

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0s'
  const totalMinutes = Math.floor(seconds / 60)
  const totalHours = Math.floor(totalMinutes / 60)
  const days = Math.floor(totalHours / 24)

  if (days > 0) {
    const remainingHours = totalHours % 24
    return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`
  }
  if (totalHours > 0) {
    const minutes = totalMinutes % 60
    return minutes > 0 ? `${totalHours}h ${minutes}m` : `${totalHours}h`
  }
  if (totalMinutes > 0) {
    return `${totalMinutes}m`
  }
  return `${Math.floor(seconds)}s`
}

export function formatDate(isoTimestamp: string): string {
  if (!isoTimestamp) return '-'
  const date = new Date(isoTimestamp)
  if (isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatPercent(n: number, decimals = 1): string {
  return `${n.toFixed(decimals)}%`
}
