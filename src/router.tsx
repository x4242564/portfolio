import { createBrowserRouter, redirect } from 'react-router'
import App, { Home, homeLoader, Login, WorkError, WorkPage, workLoader } from './App'
import { requireUserLoader } from './lib/auth'

// Links from before React Router used hashes (/#design). Rewrite them to the real
// URL before the router reads the address bar. #contact is left alone: it's the footer anchor
const LEGACY_HASHES: Record<string, string> = {
    '#home': '/',
    '#programming': '/work/programming',
    '#design': '/work/design',
    '#illustration': '/work/illustration',
    '#login': '/login',
}
const legacyPath = location.pathname === '/' ? LEGACY_HASHES[location.hash] : undefined
if (legacyPath) history.replaceState(null, '', legacyPath)

// Every page has its own URL (DESIGN 9.1). Unknown paths go home
export const router = createBrowserRouter([
    {
        path: '/',
        Component: App,
        children: [
            { index: true, loader: homeLoader, Component: Home },
            { path: 'work', loader: () => redirect('/work/programming') },
            { path: 'work/:category', loader: workLoader, Component: WorkPage, ErrorBoundary: WorkError },
            { path: 'login', Component: Login },
            // Logged-in pages (R5). The parent loader redirects logged-out visitors to /login?next=...
            // Admin code is lazy-loaded, so visitors never download it
            {
                path: 'admin',
                loader: requireUserLoader,
                children: [
                    { index: true, lazy: () => import('./pages/admin/Dashboard') },
                    { path: 'work', lazy: () => import('./pages/admin/ManageWork') },
                    { path: 'work/new', lazy: () => import('./pages/admin/WorkEditor') },
                    { path: 'work/:id', lazy: () => import('./pages/admin/WorkEditor') },
                ],
            },
            { path: '*', loader: () => redirect('/') },
        ],
    },
])
