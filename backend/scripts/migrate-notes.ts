/**
 * One-time migration: converts notes from { jobId } to { entityType: 'job', entityId }.
 * Run once with: bun run backend/scripts/migrate-notes.ts
 */
import { getCollection } from '../db'

async function migrate() {
  const col = await getCollection('notes')
  const stale = await col.find({ jobId: { $exists: true }, entityType: { $exists: false } }).toArray()

  if (stale.length === 0) {
    console.log('No notes to migrate.')
    process.exit(0)
  }

  console.log(`Migrating ${stale.length} note(s)…`)
  for (const note of stale) {
    await col.updateOne(
      { _id: note._id },
      { $set: { entityType: 'job', entityId: (note as any).jobId }, $unset: { jobId: '' } }
    )
  }
  console.log('Done.')
  process.exit(0)
}

migrate().catch((err) => { console.error(err); process.exit(1) })
