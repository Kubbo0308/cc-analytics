import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
      <p className="text-6xl font-bold text-zinc-700">404</p>
      <h1 className="text-xl font-semibold text-zinc-300">Page not found</h1>
      <p className="text-sm text-zinc-500">The page you are looking for does not exist.</p>
      <Link
        to="/"
        className="mt-2 rounded-md px-4 py-2 text-sm font-medium bg-zinc-800 text-zinc-100 hover:bg-zinc-700 transition-colors"
      >
        Go to Overview
      </Link>
    </div>
  )
}
