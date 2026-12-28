/** npm run db:setup — the same check the server runs when it starts. */
import { setupDatabase } from "./setup";

setupDatabase().then(
  () => {
    console.log("Baza de date e la zi.");
    process.exit(0);
  },
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
