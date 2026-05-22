import { Hono } from 'hono';
import { ObjectId } from 'mongodb';
import { getCollection, getObjectId } from '../db';
import { createCompanySchema, updateCompanySchema } from '../validators/companies';
import { normalizeArray, normalizeDoc } from '../utils/dto';

const companiesRouter = new Hono();

function companyIdKey(id: unknown): string {
  if (id == null) return '';
  if (id instanceof ObjectId) return id.toString();
  return String(id);
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// All companies for the user (dropdowns / combobox). No job counts.
companiesRouter.get('/select', async c => {
  const authUser = c.get('user') as any;
  if (!authUser?.id) return c.json({ error: 'Unauthorized' }, 401);
  const col = await getCollection('companies');
  const filter = { userId: getObjectId(authUser.id) } as any;
  const docs = await col
    .find(filter)
    .sort({ name: 1 })
    .collation({ locale: 'en', strength: 2 })
    .toArray();
  return c.json(normalizeArray(docs));
});

// List companies (paginated). Optional query param: ?userId=... when unauthenticated.
companiesRouter.get('/', async c => {
  const queryUserId = c.req.query('userId');
  const authUser = c.get('user') as any;
  const col = await getCollection('companies');
  const filter: any = {};
  let jobsUserId: ReturnType<typeof getObjectId> | null = null;
  if (authUser?.id) {
    filter.userId = getObjectId(authUser.id);
    jobsUserId = getObjectId(authUser.id);
  } else if (queryUserId) {
    filter.userId = getObjectId(queryUserId as string);
    jobsUserId = getObjectId(queryUserId as string);
  }

  const page = Math.max(1, parseInt(c.req.query('page') ?? '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') ?? '10', 10)));
  const search = (c.req.query('search') ?? '').trim();
  if (search) {
    const rx = escapeRegex(search);
    filter.$or = [
      { name: { $regex: rx, $options: 'i' } },
      { website: { $regex: rx, $options: 'i' } },
    ];
  }

  const [total, docs] = await Promise.all([
    col.countDocuments(filter),
    col
      .find(filter)
      .sort({ name: 1 })
      .collation({ locale: 'en', strength: 2 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
  ]);

  const normalized = normalizeArray(docs) as Array<Record<string, unknown> & { _id?: string; jobCount?: number }>;

  if (jobsUserId) {
    const jobCol = await getCollection('jobs');
    const agg = await jobCol
      .aggregate([
        { $match: { userId: jobsUserId, companyId: { $exists: true, $ne: null } } },
        { $group: { _id: '$companyId', count: { $sum: 1 } } },
      ])
      .toArray();
    const countMap = new Map<string, number>();
    for (const row of agg) {
      countMap.set(companyIdKey(row._id), row.count as number);
    }
    for (const co of normalized) {
      co.jobCount = countMap.get(co._id ?? '') ?? 0;
    }
  }

  return c.json({
    data: normalized,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  });
});

// Create company (expects body { name, userId, ... })
companiesRouter.post('/', async c => {
  const body = await c.req.json();
  const authUser = c.get('user') as any;
  if (!authUser?.id) return c.json({ error: 'Unauthorized' }, 401);
  const parsed = createCompanySchema.safeParse(body);
  if (!parsed.success) return c.json({ errors: parsed.error.format() }, 400);
  const col = await getCollection('companies');
  const escapedName = parsed.data.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const duplicate = await col.findOne({
    userId: getObjectId(authUser.id),
    name: { $regex: `^${escapedName}$`, $options: 'i' },
  } as any)
  if (duplicate) return c.json({ error: 'A company with that name already exists' }, 409)
  const now = new Date().toISOString();
  const doc = {
    userId: getObjectId(authUser.id),
    name: parsed.data.name,
    website: parsed.data.website,
    description: parsed.data.description,
    createdAt: now,
  } as any;
  const res = await col.insertOne(doc);
  const saved = await col.findOne({ _id: res.insertedId } as any);
  return c.json(saved ? normalizeDoc(saved) : { ...doc, _id: res.insertedId.toString(), userId: authUser.id }, 201);
});

// Get company by id
companiesRouter.get('/:id', async c => {
  const id = c.req.param('id') as string;
  if (!ObjectId.isValid(id)) return c.body(null, 404);
  const col = await getCollection('companies');
  const authUser = c.get('user') as any;
  const filter: any = { _id: getObjectId(id) };
  if (authUser?.id) filter.userId = getObjectId(authUser.id);
  const doc = await col.findOne(filter as any);
  if (!doc) return c.body(null, 404);
  const normalized = normalizeDoc(doc) as Record<string, unknown> & { jobCount?: number };
  if (authUser?.id) {
    const jobCol = await getCollection('jobs');
    const n = await jobCol.countDocuments({
      userId: getObjectId(authUser.id),
      companyId: getObjectId(id),
    } as any);
    normalized.jobCount = n;
  }
  return c.json(normalized);
});

// Update company (partial)
companiesRouter.put('/:id', async c => {
  const id = c.req.param('id') as string;
  const body = await c.req.json();
  const parsed = updateCompanySchema.safeParse(body);
  if (!parsed.success) return c.json({ errors: parsed.error.format() }, 400);
  const authUser = c.get('user') as any;
  if (!authUser?.id) return c.json({ error: 'Unauthorized' }, 401);

  const col = await getCollection('companies');
  const updates: any = {};
  const unset: Record<string, ''> = {};
  if (parsed.data.name) updates.name = parsed.data.name;
  if (parsed.data.website !== undefined) {
    if (parsed.data.website === '') {
      unset.website = '';
    } else {
      updates.website = parsed.data.website;
    }
  }
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (body.updatedAt === undefined) updates.updatedAt = new Date().toISOString();
  const updateOp: { $set?: typeof updates; $unset?: typeof unset } = {};
  if (Object.keys(updates).length) updateOp.$set = updates;
  if (Object.keys(unset).length) updateOp.$unset = unset;
  const res = await col.findOneAndUpdate(
    { _id: getObjectId(id), userId: getObjectId(authUser.id) } as any,
    updateOp,
    { returnDocument: 'after' } as any
  );
  const doc = res;
  return doc ? c.json(normalizeDoc(doc)) : c.body(null, 404);
});

// Delete company (cascade: jobs and their notes are also deleted)
companiesRouter.delete('/:id', async c => {
  const id = c.req.param('id') as string;
  const authUser = c.get('user') as any;
  if (!authUser?.id) return c.json({ error: 'Unauthorized' }, 401);

  const companiesCol = await getCollection('companies');
  const res = await companiesCol.deleteOne({ _id: getObjectId(id), userId: getObjectId(authUser.id) } as any);
  if (!res.deletedCount) return c.body(null, 404);

  const jobsCol = await getCollection('jobs');
  const notesCol = await getCollection('notes');
  const jobs = await jobsCol.find({ companyId: getObjectId(id), userId: getObjectId(authUser.id) } as any).toArray();
  if (jobs.length > 0) {
    const jobIds = jobs.map((j: any) => j._id);
    await notesCol.deleteMany({ entityId: { $in: jobIds } } as any);
    await jobsCol.deleteMany({ companyId: getObjectId(id), userId: getObjectId(authUser.id) } as any);
  }
  await notesCol.deleteMany({ entityType: 'company', entityId: getObjectId(id) } as any);

  return c.body(null, 204);
});

export default companiesRouter;
