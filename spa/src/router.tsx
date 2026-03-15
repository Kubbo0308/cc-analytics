import { createBrowserRouter } from 'react-router'
import { RootLayout } from './components/layout/root-layout'
import { OverviewPage } from './pages/overview'
import { SessionsPage } from './pages/sessions'
import { TimelinePage } from './pages/timeline'
import { ModelsPage } from './pages/models'
import { ToolsPage } from './pages/tools'
import { ErrorsPage } from './pages/errors'
import { NotFoundPage } from './pages/not-found'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'sessions', element: <SessionsPage /> },
      { path: 'models', element: <ModelsPage /> },
      { path: 'tools', element: <ToolsPage /> },
      { path: 'errors', element: <ErrorsPage /> },
      { path: 'timeline', element: <TimelinePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
