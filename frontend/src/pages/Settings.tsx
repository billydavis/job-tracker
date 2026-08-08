import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import ConfirmDialog from '../components/ConfirmDialog'
import PageHeader from '../components/layouts/PageHeader'
import { Button } from '../components/ui/button'
import { useDownloadBackupMutation, useRestoreBackupMutation } from '../hooks/useBackup'
import type { ApiError } from '../types'

export default function Settings() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const downloadMutation = useDownloadBackupMutation()
  const restoreMutation = useRestoreBackupMutation()

  async function handleDownload() {
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      await downloadMutation.mutateAsync()
      setStatusMessage('Backup downloaded.')
    } catch (err) {
      const apiErr = err as ApiError
      setErrorMessage(apiErr?.message ?? 'Failed to download backup')
    }
  }

  function handleFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorMessage(null)
    setStatusMessage(null)
    setPendingFile(file)
  }

  async function handleConfirmRestore() {
    if (!pendingFile) return
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const result = await restoreMutation.mutateAsync(pendingFile)
      setStatusMessage(
        `Restored ${result.restored.companies} companies, ${result.restored.jobs} applications, and ${result.restored.notes} notes.`
      )
    } catch (err) {
      const apiErr = err as ApiError
      setErrorMessage(apiErr?.message ?? 'Failed to restore backup')
    } finally {
      setPendingFile(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account and application preferences."
      />

      <section className="bg-card rounded-xl border border-border p-6 space-y-4 max-w-2xl">
        <div>
          <h2 className="text-base font-semibold text-foreground">Backup & Restore</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Download a copy of all your companies, applications, and notes as a JSON file.
            Restoring a backup replaces everything currently in your account, so it's a good
            way to move your data to a new server or recover after a mistake.
          </p>
        </div>

        {statusMessage && (
          <div className="text-sm text-foreground bg-primary/10 border border-primary/30 rounded-lg px-4 py-3">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="text-sm text-destructive bg-destructive/8 border border-destructive/30 rounded-lg px-4 py-3">
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleDownload}
            disabled={downloadMutation.isPending}
          >
            <Download className="size-4" />
            {downloadMutation.isPending ? 'Preparing…' : 'Download backup'}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={restoreMutation.isPending}
          >
            <Upload className="size-4" />
            Restore from backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChosen}
            className="hidden"
          />
        </div>
      </section>

      {pendingFile && (
        <ConfirmDialog
          title="Replace all data with this backup?"
          message={`This will permanently delete your current companies, applications, and notes, then load everything from "${pendingFile.name}". This can't be undone.`}
          confirmLabel="Restore"
          pending={restoreMutation.isPending}
          onConfirm={handleConfirmRestore}
          onCancel={() => setPendingFile(null)}
        />
      )}
    </div>
  )
}
