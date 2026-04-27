import { processPendingJobs } from "../src/lib/jobs";

async function run() {
  const startedAt = Date.now();
  const result = await processPendingJobs(20);
  const tookMs = Date.now() - startedAt;
  console.log(`Processed ${result.processed} jobs in ${tookMs}ms.`);
}

run()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => {
    process.exit(0);
  });
