import { Outlet } from 'react-router'
import { Sidebar } from './sidebar'

export function RootLayout() {
  return (
    <div className="flex h-screen bg-zinc-950">
      <Sidebar />
      <main className="flex-1 overflow-auto p-6 pt-14 sm:pt-6 bg-zinc-950">
        <Outlet />
      </main>
    </div>
  )
}
