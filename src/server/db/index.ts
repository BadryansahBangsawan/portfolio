import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";

import * as schema from "./schema";

const createDb = (d1: D1Database) => drizzle(d1, { schema });

/** Drizzle client bound to the request's D1 binding. Call inside a request. */
export const getDb = () => createDb(getCloudflareContext().env.DB);

export { schema };
