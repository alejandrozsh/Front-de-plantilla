/**
 * Único punto de contacto con el backend.
 *
 * - `VITE_API_BASE` cambia el prefijo (por omisión `/api/`, mismo origen).
 * - `headers()` es el lugar para agregar la autenticación de la empresa.
 * - `errorMessage()` entiende los formatos de error más comunes.
 */
export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || "/api/";

export function apiUrl(path: string) {
  return API_BASE.replace(/\/?$/, "/") + path.replace(/^\//, "");
}

/** Cabeceras comunes de todas las peticiones. Agrega aquí el token o la cabecera que pida tu backend. */
export function headers(extra: Record<string, string> = {}): Record<string, string> {
  return { ...extra };
}

const fallback = "No se pudo completar la consulta. Revisa la conexión con la API.";

/** Mensaje legible a partir del cuerpo de error: FastAPI (`detail`), `message` o `error`. */
export function errorMessage(body: unknown): string {
  if (!body || typeof body !== "object") return fallback;
  const e = body as { detail?: unknown; message?: unknown; error?: unknown };
  if (typeof e.detail === "string") return e.detail;
  if (Array.isArray(e.detail)) {
    const parts = e.detail.map((d) => (d && typeof d === "object" && "msg" in d ? String(d.msg) : "")).filter(Boolean);
    if (parts.length) return parts.join(". ");
  }
  if (typeof e.message === "string") return e.message;
  if (typeof e.error === "string") return e.error;
  return fallback;
}

export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const file = body instanceof File;
  const res = await fetch(apiUrl(path), {
    credentials: "same-origin",
    ...(body !== undefined
      ? {
          method: "POST",
          headers: headers({ "Content-Type": file ? body.type || "application/octet-stream" : "application/json" }),
          body: file ? body : JSON.stringify(body),
        }
      : { headers: headers() }),
    signal: signal ?? AbortSignal.timeout(125000),
  });
  if (!res.ok) throw new Error(errorMessage(await res.json().catch(() => null)));
  return await res.json();
}
