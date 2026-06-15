import { createDb } from '../src/db/client.js';
import { reconcileLedger } from '../src/jobs/reconcile.js';

const db = createDb();

try {
  const drift = await reconcileLedger(db);
  if (drift.length === 0) {
    console.log('ledger is consistent: stock_levels matches SUM(stock_movements)');
  } else {
    console.error(`found ${drift.length} drifted level(s):`);
    console.table(drift);
    process.exitCode = 1;
  }
} finally {
  await db.destroy();
}
