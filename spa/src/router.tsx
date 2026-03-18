import { createBrowserRouter } from 'react-router'
import { RootLayout } from './components/layout/root-layout'
import { OverviewPage } from './pages/overview'
import { UserDetailPage } from './pages/user-detail'
import { SessionsPage } from './pages/sessions'
import { ModelsPage } from './pages/models'
import { ToolsPage } from './pages/tools'
import { ErrorsPage } from './pages/errors'
import { RankingsPage } from './pages/rankings'
import { PluginsPage } from './pages/plugins'
import { NotFoundPage } from './pages/not-found'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'users/:userName', element: <UserDetailPage /> },
      { path: 'rankings', element: <RankingsPage /> },
      { path: 'sessions', element: <SessionsPage /> },
      { path: 'models', element: <ModelsPage /> },
      { path: 'tools', element: <ToolsPage /> },
      { path: 'errors', element: <ErrorsPage /> },
      { path: 'plugins', element: <PluginsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
