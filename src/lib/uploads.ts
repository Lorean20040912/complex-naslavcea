import path from "node:path";

/** Photos the host uploads live next to the database, outside the code, so a new deploy keeps them. */
export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads");
