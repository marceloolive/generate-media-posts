/**
 * Runs once when the server starts. Starts the background job workers, so a
 * self-hosted installation needs no separate worker process.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (!process.env.DATABASE_URL) return;

  const { startWorkers } = await import("./lib/jobs/worker");
  try {
    await startWorkers();
  } catch (error) {
    // The interface keeps working; generation waits until the workers can start.
    console.error("[jobs] Workers did not start:", error);
  }
}
