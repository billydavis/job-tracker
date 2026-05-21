import { useState, type Dispatch, type SetStateAction } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react'
import { useLogoutMutation } from '../../hooks/useAuth'
import { Button } from '../ui/button'
import Sidebar from './Sidebar'

interface Props {
  theme: 'light' | 'dark'
  setTheme: Dispatch<SetStateAction<'light' | 'dark'>>
}

export default function AppLayout({ theme, setTheme }: Props) {
  const logoutMutation = useLogoutMutation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [confirmingLogout, setConfirmingLogout] = useState(false)

  async function handleLogout() {
    setConfirmingLogout(false)
    try { await logoutMutation.mutateAsync() } catch { /* cache cleared in onSettled */ }
    navigate('/login')
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-56 shrink-0 border-r border-border bg-sidebar">
        <Sidebar />
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside className="relative z-50 flex flex-col w-56 bg-sidebar border-r border-border shadow-xl">
            <div className="flex items-center justify-end px-3 pt-3">
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-md text-muted-foreground hover:bg-accent transition-colors"
                aria-label="Close menu"
              >
                <X className="size-4" />
              </button>
            </div>
            <Sidebar onNavClick={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-3 px-4 sm:px-6 h-13 border-b border-border bg-background">
          <button
            className="lg:hidden p-1.5 rounded-md text-muted-foreground hover:bg-accent transition-colors"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>

          <span className="lg:hidden text-sm font-semibold text-foreground">Job Tracker</span>

          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>

            {confirmingLogout ? (
              <div className="flex items-center gap-1.5 pl-1">
                <span className="text-xs text-muted-foreground">Sign out?</span>
                <Button size="sm" variant="destructive" onClick={handleLogout}>
                  Yes
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmingLogout(false)}>
                  No
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setConfirmingLogout(true)}
                aria-label="Sign out"
              >
                <LogOut className="size-4" />
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
