import { useEffect, useRef, type ReactNode } from "react";
import { X, ChevronDown } from "lucide-react";
import { initials } from "../domain/operations";
export function Modal({
  title,
  children,
  close,
  side = false,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  side?: boolean;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={(side ? "side" : "") + (wide ? " wide" : "")}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <div className="modalin">
        <header>
          <h2>{title}</h2>
          <button aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Avatar({ name }: { name: string }) {
  return (
    <i className={"avatar tone" + ((name.charCodeAt(0) + name.length) % 5)}>
      {initials(name)}
    </i>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span
      className={
        "pill " +
        ({
          Bloqueado: "red",
          "Con retraso": "orange",
          "En riesgo": "yellow",
          "En tiempo": "green",
          Finalizado: "violet",
        }[value] ?? "")
      }
    >
      {value}
    </span>
  );
}
export function Select({
  value,
  onChange,
  options,
  label,
  icon,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  label: string;
  icon?: ReactNode;
}) {
  return (
    <label className="pick">
      {icon}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
