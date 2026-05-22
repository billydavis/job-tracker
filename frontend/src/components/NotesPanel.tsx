import { useEffect, useState } from 'react'
import MDEditor from '@uiw/react-md-editor'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useNotesQuery, useCreateNoteMutation, useUpdateNoteMutation, useDeleteNoteMutation } from '../hooks/useNotes'
import ConfirmDialog from './ConfirmDialog'
import { Button } from './ui/button'

interface Props {
  entityType: string
  entityId: string
}

function formatNoteDate(value?: string): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  }).format(d)
}

export default function NotesPanel({ entityType, entityId }: Props) {
  const { data: notes = [], isLoading } = useNotesQuery(entityType, entityId)
  const createMutation = useCreateNoteMutation(entityType, entityId)
  const updateMutation = useUpdateNoteMutation(entityType, entityId)
  const deleteMutation = useDeleteNoteMutation(entityType, entityId)

  const [colorMode, setColorMode] = useState<'light' | 'dark'>('light')
  const [composing, setComposing] = useState(false)
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    const root = document.documentElement
    const update = () => setColorMode(root.classList.contains('dark') ? 'dark' : 'light')
    update()
    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  async function handleCreate() {
    if (!draft.trim()) return
    await createMutation.mutateAsync(draft.trim())
    setDraft('')
    setComposing(false)
  }

  async function handleUpdate(id: string) {
    if (!editContent.trim()) return
    await updateMutation.mutateAsync({ id, content: editContent.trim() })
    setEditingId(null)
  }

  async function handleDelete() {
    if (!deletingId) return
    await deleteMutation.mutateAsync(deletingId)
    setDeletingId(null)
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-foreground">
          Notes
          {notes.length > 0 && (
            <span className="ml-1.5 text-sm font-normal text-muted-foreground">({notes.length})</span>
          )}
        </h2>
        {!composing && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 px-2.5 text-xs"
            onClick={() => { setComposing(true); setEditingId(null) }}
          >
            <Plus className="size-3.5" />
            Add note
          </Button>
        )}
      </div>

      {composing && (
        <div className="rounded-xl border border-border overflow-hidden">
          <div data-color-mode={colorMode}>
            <MDEditor
              value={draft}
              onChange={(v) => setDraft(v ?? '')}
              height={180}
              preview="edit"
              visibleDragbar={false}
            />
          </div>
          <div className="flex justify-end gap-2 px-3 py-2.5 border-t border-border bg-muted/30">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => { setComposing(false); setDraft('') }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="glassPrimary"
              size="sm"
              className="h-7 text-xs"
              disabled={!draft.trim() || createMutation.isPending}
              onClick={handleCreate}
            >
              {createMutation.isPending ? 'Saving…' : 'Save note'}
            </Button>
          </div>
        </div>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {!isLoading && notes.length === 0 && !composing && (
        <p className="text-sm text-muted-foreground">No notes yet.</p>
      )}

      <div className="space-y-3">
        {notes.map(note => (
          <div key={note._id} className="rounded-xl border border-border overflow-hidden">
            {editingId === note._id ? (
              <>
                <div data-color-mode={colorMode}>
                  <MDEditor
                    value={editContent}
                    onChange={(v) => setEditContent(v ?? '')}
                    height={180}
                    preview="edit"
                    visibleDragbar={false}
                  />
                </div>
                <div className="flex justify-end gap-2 px-3 py-2.5 border-t border-border bg-muted/30">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="glassPrimary"
                    size="sm"
                    className="h-7 text-xs"
                    disabled={!editContent.trim() || updateMutation.isPending}
                    onClick={() => handleUpdate(note._id!)}
                  >
                    {updateMutation.isPending ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </>
            ) : (
              <div className="p-4">
                <div data-color-mode={colorMode}>
                  <MDEditor.Markdown
                    source={note.content}
                    className="bg-transparent! text-sm"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 pt-3 border-t border-border">
                  <span className="text-xs text-muted-foreground">
                    {formatNoteDate(note.updatedAt ?? note.createdAt)}
                    {note.updatedAt && note.updatedAt !== note.createdAt && ' · edited'}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => { setEditingId(note._id!); setEditContent(note.content); setComposing(false) }}
                      className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      aria-label="Edit note"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingId(note._id!)}
                      className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      aria-label="Delete note"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {deletingId && (
        <ConfirmDialog
          title="Delete note?"
          message="This note will be permanently deleted."
          confirmLabel="Delete note"
          pending={deleteMutation.isPending}
          onConfirm={handleDelete}
          onCancel={() => setDeletingId(null)}
        />
      )}
    </div>
  )
}
