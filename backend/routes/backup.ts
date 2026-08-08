import { Hono } from 'hono';
import { ObjectId } from 'mongodb';
import { getCollection, getObjectId } from '../db';

const BACKUP_VERSION = 1;

const backupRouter = new Hono();

// Export all companies/jobs/notes owned by the authenticated user as a single JSON file.
backupRouter.get('/', async c => {
    const authUser = c.get('user') as any;
    if (!authUser?.id) return c.json({ error: 'Unauthorized' }, 401);
    const userId = getObjectId(authUser.id);

    const companiesCol = await getCollection('companies');
    const jobsCol = await getCollection('jobs');
    const notesCol = await getCollection('notes');

    const [companies, jobs] = await Promise.all([
        companiesCol.find({ userId } as any).toArray(),
        jobsCol.find({ userId } as any).toArray(),
    ]);

    const jobIds = jobs.map((j: any) => j._id);
    const companyIds = companies.map((co: any) => co._id);
    const notes = await notesCol
        .find({ entityId: { $in: [...jobIds, ...companyIds] } } as any)
        .toArray();

    const backup = {
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        companies: companies.map((co: any) => ({ ...co, _id: co._id.toString() })),
        jobs: jobs.map((j: any) => ({
            ...j,
            _id: j._id.toString(),
            companyId: j.companyId ? j.companyId.toString() : undefined,
        })),
        notes: notes.map((n: any) => ({
            ...n,
            _id: n._id.toString(),
            entityId: n.entityId.toString(),
        })),
    };

    const filename = `job-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    c.header('Content-Type', 'application/json');
    c.header('Content-Disposition', `attachment; filename="${filename}"`);
    return c.body(JSON.stringify(backup, null, 2));
});

// Restore from a previously exported backup, replacing all of the user's existing data.
backupRouter.post('/restore', async c => {
    const authUser = c.get('user') as any;
    if (!authUser?.id) return c.json({ error: 'Unauthorized' }, 401);
    const userId = getObjectId(authUser.id);

    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
        return c.json({ error: 'Invalid backup file' }, 400);
    }
    const { companies, jobs, notes } = body as {
        companies?: unknown[];
        jobs?: unknown[];
        notes?: unknown[];
    };
    if (!Array.isArray(companies) || !Array.isArray(jobs) || !Array.isArray(notes)) {
        return c.json({ error: 'Backup file is missing companies, jobs, or notes' }, 400);
    }

    const companiesCol = await getCollection('companies');
    const jobsCol = await getCollection('jobs');
    const notesCol = await getCollection('notes');

    // Wipe the user's existing data before restoring.
    const existingJobs = await jobsCol.find({ userId } as any).project({ _id: 1 }).toArray();
    const existingCompanies = await companiesCol.find({ userId } as any).project({ _id: 1 }).toArray();
    const existingEntityIds = [...existingJobs, ...existingCompanies].map((d: any) => d._id);
    await Promise.all([
        notesCol.deleteMany({ entityId: { $in: existingEntityIds } } as any),
        jobsCol.deleteMany({ userId } as any),
        companiesCol.deleteMany({ userId } as any),
    ]);

    // Insert companies first, remapping old ids -> newly generated ObjectIds.
    const companyIdMap = new Map<string, ObjectId>();
    if (companies.length > 0) {
        const docs = (companies as any[]).map(co => {
            const newId = new ObjectId();
            if (co._id) companyIdMap.set(String(co._id), newId);
            const { _id, userId: _u, ...rest } = co;
            return { _id: newId, userId, ...rest };
        });
        await companiesCol.insertMany(docs as any);
    }

    // Insert jobs, remapping companyId and recording old job id -> new id.
    const jobIdMap = new Map<string, ObjectId>();
    if (jobs.length > 0) {
        const docs = (jobs as any[]).map(j => {
            const newId = new ObjectId();
            if (j._id) jobIdMap.set(String(j._id), newId);
            const { _id, userId: _u, companyId, ...rest } = j;
            const mappedCompanyId = companyId ? companyIdMap.get(String(companyId)) : undefined;
            return {
                _id: newId,
                userId,
                ...(mappedCompanyId ? { companyId: mappedCompanyId } : {}),
                ...rest,
            };
        });
        await jobsCol.insertMany(docs as any);
    }

    // Insert notes, remapping entityId based on whether it referenced a job or company.
    if (notes.length > 0) {
        const docs = (notes as any[])
            .map(n => {
                const { _id, entityId, ...rest } = n;
                const mapped =
                    rest.entityType === 'company'
                        ? companyIdMap.get(String(entityId))
                        : jobIdMap.get(String(entityId));
                if (!mapped) return null;
                return { _id: new ObjectId(), entityId: mapped, ...rest };
            })
            .filter((d): d is Record<string, unknown> => d != null);
        if (docs.length > 0) await notesCol.insertMany(docs as any);
    }

    return c.json({
        ok: true,
        restored: { companies: companies.length, jobs: jobs.length, notes: notes.length },
    });
});

export default backupRouter;
