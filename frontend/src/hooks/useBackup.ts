import { useMutation, useQueryClient } from '@tanstack/react-query'
import { downloadBackup, restoreBackup, type RestoreResult } from '../api/client'

export function useDownloadBackupMutation() {
  return useMutation<void, Error, void>({
    mutationFn: downloadBackup,
  })
}

export function useRestoreBackupMutation() {
  const queryClient = useQueryClient()
  return useMutation<RestoreResult, Error, File>({
    mutationFn: restoreBackup,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
      queryClient.invalidateQueries({ queryKey: ['companies'] })
    },
  })
}
