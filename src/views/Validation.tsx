import { useState, useEffect } from "react";
import { api } from "../services/api";
type Score = {
  correct: number;
  answered: number;
  precision: number;
  coverage: number;
  cases: number;
  positives: number;
  precisionCI: number[];
  correctAbstentions: number;
};
type Report = {
  model: string;
  previous: Score;
  first: Score;
  qwen: Score;
  regression: Score;
  quality: {
    label: string;
    n: number;
    exact: number;
    review: number;
    answers: number;
    correct: number;
  }[];
  photos: { correct: number; count: number };
};
export default function Validation() {
  const [data, set] = useState<Report>(),
    [error, fail] = useState(false);
  useEffect(() => {
    api<Report>("evaluation")
      .then(set)
      .catch(() => fail(true));
  }, []);
  if (!data)
    return (
      <p>{error ? "Mediciones no disponibles." : "Cargando mediciones…"}</p>
    );
  const first = data.first;
  return (
    <div className="markets">
      <section className="panel pad">
        <h2>Primera validación · México</h2>
        <p>
          Resultados guardados con {data.model}. La muestra contiene{" "}
          {first.positives} productos y {first.cases - first.positives}{" "}
          descripciones ambiguas. Todas las consultas son sintéticas.
        </p>
        <div className="counts">
          <div>
            <strong>{first.precision}%</strong>Precisión · {first.correct} de{" "}
            {first.answered} propuestas
          </div>
          <div>
            <strong>{first.coverage}%</strong>Cobertura · {first.answered} de{" "}
            {first.cases} consultas
          </div>
          <div>
            <strong>{first.cases - first.answered}</strong>Enviadas a revisión
          </div>
          <div>
            <strong>
              {first.correct} / {first.positives}
            </strong>
            Productos bien clasificados
          </div>
        </div>
        <div className="notice">
          Intervalo de Wilson al 95 % de {first.precisionCI[0]} % a{" "}
          {first.precisionCI[1]} %. La muestra aún no permite garantizar un 95 %
          de precisión en producción.
        </div>
      </section>
      <div className="pair">
        <section className="panel pad">
          <h2>Comparación de métodos</h2>
          {(
            [
              ["Versión inicial", data.previous],
              ["Voto de Qwen con índice nuevo", data.qwen],
              ["Índice, Qwen y reglas de revisión", first],
            ] as const
          ).map(([title, m]) => (
            <div className="marketLine" key={title}>
              <b>{title}</b>
              <p>
                {m.correct} de {m.answered} propuestas correctas · {m.precision}
                %
              </p>
              <meter max={100} value={m.precision} />
              <small>Cobertura {m.coverage}%</small>
            </div>
          ))}
          <h3>Repetición después de corregir errores</h3>
          <p>
            Se acertaron {data.regression.correct} de {data.regression.answered}{" "}
            propuestas al repetir la misma muestra. Cobertura de{" "}
            {data.regression.coverage}% sobre {data.regression.cases} consultas.
            Es una prueba de regresión sobre casos conocidos.
          </p>
        </section>
        <section className="panel pad">
          <h2>Pruebas visuales iniciales</h2>
          <p>Consulta la serie por capítulo en Imágenes.</p>
          <p>Lectura exacta de la etiqueta y propuestas del índice sin Qwen.</p>
          {data.quality.map((r) => (
            <div key={r.label} className="marketLine">
              <b>
                {r.label} · {r.exact}/{r.n} textos exactos
              </b>
              <p>
                {r.review} lecturas para revisar · {r.answers} propuestas ·{" "}
                {r.correct} aciertos
              </p>
            </div>
          ))}
          <h3>Envases reales</h3>
          <p>
            La marca coincidió exactamente en {data.photos.correct} de{" "}
            {data.photos.count} imágenes de cinco productos de Open Food Facts
            en tres tamaños. El reconocimiento de marca no valida la fracción.
          </p>
        </section>
      </div>
    </div>
  );
}
