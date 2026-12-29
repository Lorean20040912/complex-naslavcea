/** Runs once when the server starts: the database is ready before the first visitor arrives. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { setupDatabase } = await import("./db/setup");
    await setupDatabase();
    const { startMailer } = await import("./lib/mail");
    startMailer();
    const { startCalendars } = await import("./lib/ical");
    startCalendars();
  }
}
