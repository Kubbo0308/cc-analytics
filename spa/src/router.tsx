import { createBrowserRouter } from 'react-router'
import { RootLayout } from './components/layout/root-layout'
import { OverviewPage } from './pages/overview'
import { SessionsPage } from './pages/sessions'
import { NotFoundPage } from './pages/not-found'
import { PlaceholderPage } from './pages/placeholder'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'sessions', element: <SessionsPage /> },
      { path: 'models', element: <PlaceholderPage title="Models" /> },
      { path: 'tools', element: <PlaceholderPage title="Tools" /> },
      { path: 'errors', element: <PlaceholderPage title="Errors" /> },
      { path: 'timeline', element: <PlaceholderPage title="Timeline" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
