import type { ReactNode } from 'react'

interface StatCardProps {
  title: string
  value: string | number
  description?: string
  icon?: ReactNode
}

export function StatCard({ title, value, description, icon }: StatCardProps) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex items-center justify-between pb-2">
        <p className="text-sm font-medium text-zinc-400">{title}</p>
        {icon && <div className="text-zinc-500">{icon}</div>}
      </div>
      <div className="text-2xl font-bold text-zinc-100">{value}</div>
      {description && (
        <p className="mt-1 text-xs text-zinc-500">{description}</p>
      )}
    </div>
  )
}
