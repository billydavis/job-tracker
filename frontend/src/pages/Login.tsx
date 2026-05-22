import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useLoginMutation, useRegisterMutation } from '../hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const inputClass =
  'auth-input border-border bg-background text-foreground placeholder:text-muted-foreground ' +
  'focus-visible:ring-ring/50'

interface PasswordStrength {
  label: 'Weak' | 'Medium' | 'Strong'
  color: string
}

function getFriendlyAuthError(error: unknown, isRegister: boolean): string {
  const e = error as { error?: string; message?: string }
  const raw = (e?.error ?? e?.message ?? '').trim()
  const normalized = raw.toLowerCase()

  if (!isRegister) {
    const looksLikeCredentialError =
      normalized.includes('invalid credentials') ||
      normalized.includes('invalid email or password') ||
      normalized.includes('incorrect password') ||
      normalized.includes('wrong password') ||
      normalized.includes('user not found') ||
      normalized.includes('unauthorized')

    if (looksLikeCredentialError) {
      return 'Invalid email or password. Please try again.'
    }
  }

  return raw || 'Request failed'
}

function getPasswordStrength(value: string): PasswordStrength {
  let score = 0
  if (value.length >= 8) score += 1
  if (/[A-Z]/.test(value)) score += 1
  if (/[a-z]/.test(value)) score += 1
  if (/\d/.test(value)) score += 1
  if (/[^A-Za-z0-9]/.test(value)) score += 1
  if (score <= 2) return { label: 'Weak', color: 'bg-destructive' }
  if (score <= 4) return { label: 'Medium', color: 'bg-amber-500' }
  return { label: 'Strong', color: 'bg-emerald-500' }
}

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [name, setName] = useState('')
  const [isRegister, setIsRegister] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const loginMutation = useLoginMutation()
  const registerMutation = useRegisterMutation()

  const passwordStrength = getPasswordStrength(password)
  const showPasswordChecks = isRegister && password.length > 0

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (isRegister) {
      if (password !== confirmPassword) {
        setError('Passwords do not match')
        return
      }
      if (passwordStrength.label === 'Weak') {
        setError('Please choose a stronger password')
        return
      }
    }

    try {
      if (isRegister) {
        await registerMutation.mutateAsync({ name, email, password })
      } else {
        await loginMutation.mutateAsync({ email, password })
      }
    } catch (err) {
      setError(getFriendlyAuthError(err, isRegister))
    }
  }

  const submitting = loginMutation.isPending || registerMutation.isPending

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">
          {isRegister ? 'Create account' : 'Sign in'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isRegister ? 'Start tracking your applications.' : 'Welcome back.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {isRegister && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              className={inputClass}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Jane Smith"
              required
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            className={inputClass}
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className={`${inputClass} pr-10`}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {showPasswordChecks && (
            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>Password strength</span>
                <span className="font-medium">{passwordStrength.label}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full ${passwordStrength.color} transition-all`}
                  style={{ width: `${(Math.min(password.length, 12) / 12) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
        {isRegister && (
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                className={`${inputClass} pr-10`}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(v => !v)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
              >
                {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}

        <Button
          type="submit"
          disabled={submitting}
          className="mt-2 h-10 w-full"
        >
          {submitting ? 'Please wait...' : isRegister ? 'Create account' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {isRegister ? 'Already have an account? ' : "Don't have an account? "}
        <button
          type="button"
          onClick={() => { setIsRegister(s => !s); setError(null) }}
          className="font-medium text-primary hover:underline underline-offset-4"
        >
          {isRegister ? 'Sign in' : 'Register'}
        </button>
      </p>
    </div>
  )
}
