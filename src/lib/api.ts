export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The request never reached the server. */
export class OfflineError extends Error {
  constructor() {
    super('Sin conexión. Revisa tu señal e inténtalo de nuevo.');
  }
}

/** Better Auth answers in English with a code. */
const signInErrors: Record<string, string> = {
  INVALID_OTP: 'El código no es correcto. Revísalo e inténtalo de nuevo.',
  OTP_EXPIRED: 'El código ya venció. Pide uno nuevo.',
  TOO_MANY_ATTEMPTS: 'Demasiados intentos con este código. Pide uno nuevo.',
  INVALID_EMAIL: 'Ese correo no parece válido. Revísalo.',
};

export async function api<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new OfflineError();
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? signInErrors[data?.code] ?? (response.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Algo salió mal. Inténtalo de nuevo.'));
  }
  return data as T;
}
