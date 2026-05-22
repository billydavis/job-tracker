import { useEffect, useState, type FormEvent } from 'react'
import type { Company } from '../types'
import { Button } from './ui/button'

export interface CompanyFormData {
  name: string
  website: string
  description: string
}

interface Props {
  company?: Company
  onSubmit: (data: CompanyFormData) => Promise<void>
  onClose: () => void
}

function blankForm(company?: Company): CompanyFormData {
  return {
    name: company?.name ?? '',
    website: company?.website ?? '',
    description: company?.description ?? '',
  }
}

function isValidHttpUrl(s: string): boolean {
  try {
    const u = new URL(s)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch { return false }
}

const inputCls =
  'w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground ' +
  'placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 ' +
  'focus:border-ring transition-colors text-sm'

const labelCls = 'block text-sm font-medium text-foreground mb-1'

export default function CompanyModal({ company, onSubmit, onClose }: Props) {
  const isEdit = Boolean(company?._id)
  const [form, setForm] = useState<CompanyFormData>(() => blankForm(company))
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) { setError('Company name is required.'); return }
    const website = form.website.trim()
    if (website && !isValidHttpUrl(website)) {
      setError('Website must be a valid URL (e.g. https://example.com)')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await onSubmit({ name, website, description: form.description })
      onClose()
    } catch (err) {
      const e = err as { error?: string; message?: string }
      setError(e?.error ?? e?.message ?? 'Something went wrong')
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[oklch(0.10_0.008_258)]/70 backdrop-blur-[2px] p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-lg bg-card rounded-2xl shadow-xl border border-border overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-base font-semibold text-foreground">
            {isEdit ? 'Edit company' : 'Add company'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors text-lg leading-none"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div>
            <label className={labelCls}>
              Company name <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Acme Corp"
              autoFocus
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Website</label>
            <input
              type="text"
              inputMode="url"
              value={form.website}
              onChange={(e) => setForm(f => ({ ...f, website: e.target.value }))}
              placeholder="https://example.com"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Brief description of the company…"
              rows={4}
              className={inputCls + ' resize-none'}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="glassPrimary" size="sm" disabled={submitting}>
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Add company'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
