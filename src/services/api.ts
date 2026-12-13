export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch("/api/" + path, {
    ...(body !== undefined
      ? {
          method: "POST",
          headers: {
            "Content-Type":
              body instanceof File ? body.type : "application/json",
          },
          body: body instanceof File ? body : JSON.stringify(body),
        }
      : {}),
    signal: signal ?? AbortSignal.timeout(125000),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(
      typeof error?.detail === "string"
        ? error.detail
        : "No se pudo completar la consulta. Revisa la conexión con la API.",
    );
  }
  return await res.json();
}
