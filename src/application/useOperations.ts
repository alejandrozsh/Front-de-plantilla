import { useEffect, useState, useCallback } from "react";
import { api } from "../services/api";
import type { Data } from "../domain/operations";
export function useOperations(interval: number) {
  const [data, set] = useState<Data>(),
    [error, fail] = useState(""),
    [version, reload] = useState(0);
  const refresh = useCallback(() => reload((x) => x + 1), []);
  useEffect(() => {
    const ctl = new AbortController();
    const fetchData = () =>
      api<Data>(
        "operations",
        undefined,
        AbortSignal.any([ctl.signal, AbortSignal.timeout(55000)]),
      )
        .then((d) => {
          if (!d.rows || !d.stages) throw Error();
          set(d);
          fail("");
        })
        .catch(() => {
          if (!ctl.signal.aborted)
            fail(
              "No se pudo actualizar la operación. Comprueba que el backend esté disponible.",
            );
        });
    fetchData();
    const id = interval ? setInterval(fetchData, interval * 1000) : undefined;
    return () => {
      ctl.abort();
      clearInterval(id);
    };
  }, [interval, version]);
  return { data, error, refresh };
}
