import { Hono } from 'hono';
import { getCollection, getObjectId } from '../db';
import { createNoteSchema, updateNoteSchema } from '../validators/notes';
import { normalizeArray, normalizeDoc } from '../utils/dto';

const notesRouter = new Hono();

/** Verify the entity exists and belongs to the auth user. Returns 404 error response or null. */
async function checkEntityOwnership(c: any, entityType: string, entityId: string): Promise<boolean> {
  const authUser = c.get('user') as any;
  if (!authUser?.id) return false;
  const collection = entityType === 'job' ? 'jobs' : entityType === 'company' ? 'companies' : null;
  if (!collection) return false;
  const col = await getCollection(collection);
  const doc = await col.findOne({ _id: getObjectId(entityId), userId: getObjectId(authUser.id) } as any);
  return doc != null;
}

// List notes: ?entityType=job&entityId=<id>
notesRouter.get('/', async c => {
  const entityType = c.req.query('entityType');
  const entityId = c.req.query('entityId');
  const authUser = c.get('user') as any;
  const notesCol = await getCollection('notes');

  if (entityType && entityId) {
    const owned = await checkEntityOwnership(c, entityType, entityId);
    if (!owned) return c.json({ error: 'Not found' }, 404);
    const docs = await notesCol.find({ entityType, entityId: getObjectId(entityId) } as any).toArray();
    return c.json(normalizeArray(docs));
  }

  // No filter — return all notes for the auth user's entities
  if (!authUser?.id) return c.json([]);
  const jobsCol = await getCollection('jobs');
  const companiesCol = await getCollection('companies');
  const [jobs, companies] = await Promise.all([
    jobsCol.find({ userId: getObjectId(authUser.id) }).project({ _id: 1 }).toArray(),
    companiesCol.find({ userId: getObjectId(authUser.id) }).project({ _id: 1 }).toArray(),
  ]);
  const entityIds = [...jobs, ...companies].map((d: any) => d._id);
  const docs = await notesCol.find({ entityId: { $in: entityIds } } as any).toArray();
  return c.json(normalizeArray(docs));
});

// Create a note
notesRouter.post('/', async c => {
  const body = await c.req.json();
  const parsed = createNoteSchema.safeParse(body);
  if (!parsed.success) return c.json({ errors: parsed.error.format() }, 400);

  const authUser = c.get('user') as any;
  if (!authUser?.id) return c.json({ error: 'Unauthorized' }, 401);

  const owned = await checkEntityOwnership(c, parsed.data.entityType, parsed.data.entityId);
  if (!owned) return c.json({ error: 'Entity not found or not owned by user' }, 404);

  const col = await getCollection('notes');
  const now = new Date().toISOString();
  const doc = {
    entityType: parsed.data.entityType,
    entityId: getObjectId(parsed.data.entityId),
    content: parsed.data.content,
    createdAt: now,
  } as any;
  const res = await col.insertOne(doc);
  const saved = await col.findOne({ _id: res.insertedId } as any);
  return c.json(saved ? normalizeDoc(saved) : { ...doc, _id: res.insertedId.toString(), entityId: parsed.data.entityId }, 201);
});

// Get a note by id
notesRouter.get('/:id', async c => {
  const id = c.req.param('id') as string;
  const col = await getCollection('notes');
  const doc = await col.findOne({ _id: getObjectId(id) } as any);
  return doc ? c.json(normalizeDoc(doc)) : c.body(null, 404);
});

// Update a note
notesRouter.put('/:id', async c => {
  const id = c.req.param('id') as string;
  const body = await c.req.json();
  const parsed = updateNoteSchema.safeParse(body);
  if (!parsed.success) return c.json({ errors: parsed.error.format() }, 400);
  const col = await getCollection('notes');
  const res = await col.findOneAndUpdate(
    { _id: getObjectId(id) } as any,
    { $set: { content: parsed.data.content, updatedAt: new Date().toISOString() } },
    { returnDocument: 'after' } as any
  );
  return res ? c.json(normalizeDoc(res)) : c.body(null, 404);
});

// Delete a note
notesRouter.delete('/:id', async c => {
  const id = c.req.param('id') as string;
  const col = await getCollection('notes');
  const res = await col.deleteOne({ _id: getObjectId(id) } as any);
  return c.body(null, res.deletedCount ? 204 : 404);
});

export default notesRouter;
