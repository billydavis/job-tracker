import './setup';

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Hono } from 'hono';
import authRouter from '../routes/auth';
import jobsRouter from '../routes/jobs';
import companiesRouter from '../routes/companies';
import notesRouter from '../routes/notes';
import backupRouter from '../routes/backup';
import auth from '../middleware/auth';
import { connect, getCollection } from '../db';

describe('Backup — export and restore (real MongoDB)', () => {
    let app: Hono;

    beforeAll(async () => {
        await connect();
    });

    beforeEach(async () => {
        const colNames = ['users', 'jobs', 'companies', 'notes'];
        for (const n of colNames) {
            const col = await getCollection(n);
            await col.deleteMany({});
        }

        app = new Hono();
        app.route('/api/auth', authRouter);
        app.use('/api/jobs', auth);
        app.use('/api/jobs/*', auth);
        app.use('/api/companies', auth);
        app.use('/api/companies/*', auth);
        app.use('/api/notes', auth);
        app.use('/api/notes/*', auth);
        app.use('/api/backup', auth);
        app.use('/api/backup/*', auth);
        app.route('/api/jobs', jobsRouter);
        app.route('/api/companies', companiesRouter);
        app.route('/api/notes', notesRouter);
        app.route('/api/backup', backupRouter);
    });

    afterAll(async () => {
        const db = await connect();
        const name = db.databaseName;
        if (name !== 'job-tracker-test') {
            throw new Error(`Refusing to drop database "${name}": tests must use job-tracker-test only.`);
        }
        await db.dropDatabase();
    });

    async function registerUser(email: string) {
        const regReq = new Request('http://localhost/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Backup User', email, password: 'password123' }),
        });
        const regRes = await app.fetch(regReq);
        expect(regRes.status).toBe(201);
        return (regRes.headers.get('set-cookie') ?? '').split(';')[0];
    }

    it('round-trips companies, jobs, and notes through export then restore', async () => {
        const cookie = await registerUser('backup1@example.com');

        const coRes = await app.fetch(new Request('http://localhost/api/companies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookie },
            body: JSON.stringify({ name: 'Acme', website: 'https://acme.test' }),
        }));
        expect(coRes.status).toBe(201);
        const company = await coRes.json() as { _id: string };

        const jobRes = await app.fetch(new Request('http://localhost/api/jobs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookie },
            body: JSON.stringify({ companyId: company._id, title: 'Engineer', status: 'applied' }),
        }));
        expect(jobRes.status).toBe(201);
        const job = await jobRes.json() as { _id: string };

        const noteRes = await app.fetch(new Request('http://localhost/api/notes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookie },
            body: JSON.stringify({ entityType: 'job', entityId: job._id, content: 'Followed up' }),
        }));
        expect(noteRes.status).toBe(201);

        const exportRes = await app.fetch(new Request('http://localhost/api/backup', {
            headers: { Cookie: cookie },
        }));
        expect(exportRes.status).toBe(200);
        const backup = await exportRes.json() as any;
        expect(backup.companies).toHaveLength(1);
        expect(backup.jobs).toHaveLength(1);
        expect(backup.notes).toHaveLength(1);

        const restoreRes = await app.fetch(new Request('http://localhost/api/backup/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookie },
            body: JSON.stringify(backup),
        }));
        expect(restoreRes.status).toBe(200);
        const restoreBody = await restoreRes.json() as any;
        expect(restoreBody.restored).toEqual({ companies: 1, jobs: 1, notes: 1 });

        const companiesListRes = await app.fetch(new Request('http://localhost/api/companies?page=1&limit=20', {
            headers: { Cookie: cookie },
        }));
        const companiesList = await companiesListRes.json() as { data: any[]; total: number };
        expect(companiesList.total).toBe(1);
        expect(companiesList.data[0].name).toBe('Acme');
        // Restoring generates fresh ids rather than reusing the originals.
        expect(companiesList.data[0]._id).not.toBe(company._id);

        const jobsListRes = await app.fetch(new Request('http://localhost/api/jobs?page=1&limit=20', {
            headers: { Cookie: cookie },
        }));
        const jobsList = await jobsListRes.json() as { data: any[]; total: number };
        expect(jobsList.total).toBe(1);
        const restoredJob = jobsList.data[0];
        expect(restoredJob.title).toBe('Engineer');
        expect(restoredJob.companyId).toBe(companiesList.data[0]._id);

        const notesListRes = await app.fetch(new Request(
            `http://localhost/api/notes?entityType=job&entityId=${restoredJob._id}`,
            { headers: { Cookie: cookie } },
        ));
        const notesList = await notesListRes.json() as any[];
        expect(notesList).toHaveLength(1);
        expect(notesList[0].content).toBe('Followed up');
    });

    it('scopes restore to the authenticated user and does not touch other users data', async () => {
        const cookieA = await registerUser('userA@example.com');
        const cookieB = await registerUser('userB@example.com');

        await app.fetch(new Request('http://localhost/api/companies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookieB },
            body: JSON.stringify({ name: 'B Co' }),
        }));

        const restoreRes = await app.fetch(new Request('http://localhost/api/backup/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookieA },
            body: JSON.stringify({ version: 1, companies: [], jobs: [], notes: [] }),
        }));
        expect(restoreRes.status).toBe(200);

        const bListRes = await app.fetch(new Request('http://localhost/api/companies?page=1&limit=20', {
            headers: { Cookie: cookieB },
        }));
        const bList = await bListRes.json() as { total: number };
        expect(bList.total).toBe(1);
    });

    it('rejects a malformed backup file', async () => {
        const cookie = await registerUser('badbackup@example.com');
        const res = await app.fetch(new Request('http://localhost/api/backup/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookie },
            body: JSON.stringify({ not: 'a backup' }),
        }));
        expect(res.status).toBe(400);
    });
});
