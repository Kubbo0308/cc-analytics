interface PlaceholderPageProps {
  title: string
}

export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">{title}</h1>
      </div>
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-16 text-center text-sm text-zinc-500">
        {title} page coming soon.
      </div>
    </div>
  )
}
