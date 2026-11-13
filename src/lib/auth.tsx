import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

// What /api/auth/me and /api/auth/login send back about a user
export type User = { name: string; email: string }

type Auth = {
    user: User | null
    loading: boolean
    login: (email: string, password: string) => Promise<void>
    logout: () => Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

// JSON POST to our own API. Same origin, so the session cookie is sent automatically
function post(path: string, body: unknown) {
    return fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [loading, setLoading] = useState(true)

    // Ask the server once on load: the cookie is httpOnly, so only the server can tell us
    useEffect(() => {
        fetch('/api/auth/me')
            .then((response) => response.json())
            .then((data: { user: User | null }) => setUser(data.user))
            .catch(() => setUser(null))
            .finally(() => setLoading(false))
    }, [])

    async function login(email: string, password: string) {
        const response = await post('/api/auth/login', { email, password })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.error?.message ?? 'Something went wrong, try again')
        setUser(data.user)
    }

    async function logout() {
        await post('/api/auth/logout', {})
        setUser(null)
    }

    return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
}

// Read the auth state from any component inside <AuthProvider>
export function useAuth(): Auth {
    const auth = useContext(AuthContext)
    if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
    return auth
}

