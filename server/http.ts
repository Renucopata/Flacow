import type { Context } from 'hono';
import { z } from 'zod';

z.config(z.locales.es());

export type Env = { Variables: { userId: string; email: string } };

type Status = 400 | 401 | 404 | 429 | 502;

export class HttpError extends Error {
  status: Status;
  constructor(status: Status, message: string) {
    super(message);
    this.status = status;
  }
}

/** Reads and checks a JSON body. If the address carries an id, it must match the one in the body. */
export async function body<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, issue ? `${issue.path.join('.')}: ${issue.message}` : 'Datos no válidos');
  }
  const id = c.req.param('id');
  if (id !== undefined && (parsed.data as { id?: string }).id !== id) throw new HttpError(400, 'El identificador no coincide');
  return parsed.data;
}
