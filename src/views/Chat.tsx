import { useState, useEffect, useRef } from "react";
import {
  Plus,
  Trash2,
  ArrowUp,
  MessageSquare,
  Copy,
  X,
  Check,
} from "lucide-react";
import { api } from "../services/api";
type Turn = { role: "user" | "assistant"; content: string };
type Conversation = { id: string; ref?: string; turns: Turn[] };
const key = "aura.session.chat.v1";
function make(ref?: string): Conversation {
  return { id: crypto.randomUUID(), ref, turns: [] };
}
function initial(ref?: string): Conversation[] {
  let items: Conversation[] = [];
  try {
    items = JSON.parse(sessionStorage.getItem(key) || "[]");
  } catch {}
  if (!items.length || (ref && items[0].ref !== ref)) items.unshift(make(ref));
  return items;
}
export default function Chat({
  reference,
  mini = false,
}: {
  reference?: string;
  mini?: boolean;
}) {
  const [items, set] = useState(() => initial(reference)),
    [text, write] = useState(""),
    [busy, wait] = useState(false),
    [copied, copy] = useState(-1);
  const current = items[0],
    end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    sessionStorage.setItem(key, JSON.stringify(items));
    end.current?.scrollIntoView({ block: "nearest" });
  }, [items, busy]);
  function update(c: Conversation) {
    set((a) =>
      [c, ...a.filter((i) => i.id !== c.id && i.turns.length)].slice(0, 20),
    );
  }
  async function send(msg: string) {
    if (busy || !msg.trim()) return;
    const turns: Turn[] = [
      ...current.turns,
      { role: "user", content: msg.trim() },
    ];
    wait(true);
    write("");
    update({ ...current, turns });
    let answer: string;
    try {
      answer = (
        await api<{ text: string }>("chat", {
          message: msg,
          ref: current.ref,
          history: current.turns.filter((t) => t.role === "user").slice(-5),
        })
      ).text;
    } catch {
      answer =
        "Se interrumpió la consulta. Comprueba la conexión y vuelve a intentarlo.";
    }
    update({
      ...current,
      turns: [...turns, { role: "assistant" as const, content: answer }].slice(
        -60,
      ),
    });
    wait(false);
  }
  return (
    <div className={"panel chat " + (mini ? "mini" : "")}>
      <aside>
        <button className="btn" disabled={busy} onClick={() => update(make())}>
          <Plus size={16} />
          Nuevo chat
        </button>
        <small>Conversaciones</small>
        {items
          .filter((i) => i.turns.length)
          .map((i) => (
            <div key={i.id} className={i.id === current.id ? "active" : ""}>
              <button disabled={busy} onClick={() => update(i)}>
                <MessageSquare size={15} />
                <span>{i.turns[0].content}</span>
              </button>
              <button
                disabled={busy}
                aria-label="Borrar conversación"
                onClick={() =>
                  set(
                    items.length === 1
                      ? [make()]
                      : items.filter((a) => a.id !== i.id),
                  )
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
      </aside>
      <section>
        <header>
          <h2>Asistente AURA</h2>
          {current.ref ? (
            <button
              disabled={busy}
              className="btn"
              onClick={() => update(make())}
            >
              {current.ref}
              <X size={14} />
            </button>
          ) : (
            <small>Operaciones · Normativa · Clasificación</small>
          )}
        </header>
        <div className="messages" aria-live="polite">
          {!current.turns.length ? (
            <div className="welcome">
              <img width="48" src="/aura.svg" alt="" />
              <h1>¿En qué te ayudo?</h1>
              <p>
                {current.ref
                  ? "Consulta este expediente o cualquier otro tema de la empresa."
                  : "Operaciones de CREA, clasificación arancelaria y cambios en la normativa de México, España y EE. UU."}
              </p>
              <div>
                {(current.ref
                  ? [
                      "Resume este expediente",
                      "¿Cuánto tiempo lleva?",
                      "¿Hay bloqueos?",
                    ]
                  : [
                      "Resumen de CREA",
                      "Archivos con más retraso",
                      "Clasifica café de Veracruz",
                      "¿Cuándo se actualizó la tarifa de EE. UU.?",
                      "Últimos cambios en la normativa de España",
                    ]
                ).map((s) => (
                  <button className="btn" key={s} onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            current.turns.map((m, i) => (
              <article key={i} className={m.role}>
                {m.role === "assistant" && (
                  <img src="/aura.svg" alt="la empresa" width={23} />
                )}
                <div>
                  {m.content
                    .split("**")
                    .map((part, j) =>
                      j % 2 ? <strong key={j}>{part}</strong> : part,
                    )}
                  {m.role === "assistant" && (
                    <button
                      aria-label="Copiar respuesta"
                      onClick={async () => {
                        await navigator.clipboard.writeText(m.content);
                        copy(i);
                      }}
                    >
                      {copied === i ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
          {busy && <p>Consultando…</p>}
          <div ref={end} />
        </div>
        <div className="composer">
          <textarea
            rows={2}
            maxLength={800}
            value={text}
            placeholder="Escribe una pregunta…"
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(text);
              }
            }}
          />
          <button
            aria-label="Enviar"
            disabled={busy || !text.trim()}
            onClick={() => send(text)}
          >
            <ArrowUp size={20} />
          </button>
        </div>
        <small>Historial en esta pestaña · Verifica las respuestas.</small>
      </section>
    </div>
  );
}
