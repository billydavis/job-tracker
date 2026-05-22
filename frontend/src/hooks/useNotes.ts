import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createNote, deleteNote, getNotes, updateNote } from '../api/client'
import type { Note } from '../types'

export const notesQueryKey = (entityType: string, entityId: string) =>
  ['notes', entityType, entityId] as const

export function useNotesQuery(entityType: string, entityId: string) {
  return useQuery<Note[]>({
    queryKey: notesQueryKey(entityType, entityId),
    queryFn: () => getNotes(entityType, entityId),
    enabled: Boolean(entityType) && Boolean(entityId),
    select: (data) => data ?? [],
  })
}

export function useCreateNoteMutation(entityType: string, entityId: string) {
  const queryClient = useQueryClient()
  return useMutation<Note, Error, string>({
    mutationFn: (content) => createNote({ entityType, entityId, content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notesQueryKey(entityType, entityId) })
    },
  })
}

export function useUpdateNoteMutation(entityType: string, entityId: string) {
  const queryClient = useQueryClient()
  return useMutation<Note, Error, { id: string; content: string }>({
    mutationFn: ({ id, content }) => updateNote(id, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notesQueryKey(entityType, entityId) })
    },
  })
}

export function useDeleteNoteMutation(entityType: string, entityId: string) {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: deleteNote,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notesQueryKey(entityType, entityId) })
    },
  })
}
