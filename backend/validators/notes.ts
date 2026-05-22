import { z } from 'zod';

export const VALID_ENTITY_TYPES = ['job', 'company'] as const;
export type NoteEntityType = typeof VALID_ENTITY_TYPES[number];

export const createNoteSchema = z.object({
  entityType: z.enum(VALID_ENTITY_TYPES),
  entityId: z.string().min(1, 'entityId is required'),
  content: z.string().min(1, 'content is required'),
});

export const updateNoteSchema = z.object({
  content: z.string().min(1, 'content is required'),
});

export type CreateNote = z.infer<typeof createNoteSchema>;
export type UpdateNote = z.infer<typeof updateNoteSchema>;
