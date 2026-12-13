import { useRef, useState } from "react";
import {
  ImageUp,
  FileWarning,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
} from "lucide-react";
import { maxFiles, type Outcome } from "../domain/uploads";
import "./imageDrop.css";

const names: Record<string, string> = {
  name: "Pieza",
  material: "Material",
  dimension: "Cota",
  scale: "Escala",
};
const accept =
  "image/*,application/pdf,.pdf,.heic,.heif,.hif,.avif,.jfif,.jpe,.apng,.tif,.tiff,.jp2,.j2k,.dib,.psd,.qoi,.tga,.ico,.pcx,.ppm,.pgm,.pbm,.pnm,.svg";

export default function ImageDrop({
  disabled,
  progress,
  files,
  onFiles,
}: {
  disabled: boolean;
  progress: string;
  files: Outcome[];
  onFiles: (files: File[]) => void;
}) {
  const [active, drag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  function deliver(list: FileList | null) {
    if (list?.length && !disabled) onFiles(Array.from(list));
  }
  return (
    <div className="fileIntake">
      <div
        className={"dropTarget" + (active && !disabled ? " over" : "")}
        onDragOver={(event) => {
          event.preventDefault();
          const allowed =
            !disabled && event.dataTransfer.types.includes("Files");
          event.dataTransfer.dropEffect = allowed ? "copy" : "none";
          drag(allowed);
        }}
        onDragLeave={(event) => {
          if (!(
            event.relatedTarget instanceof Node &&
            event.currentTarget.contains(event.relatedTarget)
          ))
            drag(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          drag(false);
          deliver(event.dataTransfer.files);
        }}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          aria-label="Seleccionar imágenes o PDF"
          aria-describedby="fileLimit"
        >
          <span className="uploadSymbol">
            {progress ? (
              <LoaderCircle size={23} className="readingSpin" />
            ) : (
              <ImageUp size={23} />
            )}
          </span>
          <span>
            {progress ? (
              <strong>{progress}</strong>
            ) : (
              <>
                <strong>
                  {active
                    ? "Suelta los archivos aquí"
                    : "Arrastra imágenes o PDF aquí"}
                </strong>
                <span>
                  o <b>selecciona archivos</b> de tu dispositivo
                </span>
              </>
            )}
          </span>
        </button>
        <input
          hidden
          ref={input}
          multiple
          type="file"
          accept={accept}
          onChange={(event) => {
            deliver(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
        />
      </div>
      <div className="dropHint" id="fileLimit">
        Hasta {maxFiles} archivos por carga · 6 MB por archivo
      </div>
      <details className="formatHelp">
        <summary>Formatos compatibles</summary>
        <p>
          JPG, JPEG, JFIF, PNG, WebP, HEIC, HEIF, AVIF, GIF, TIFF, BMP, DIB,
          JPEG 2000, ICO, PCX, TGA, QOI, PNM, PSD, SVG estático y PDF.
        </p>
        <p>
          Máximo 16 megapíxeles por imagen. En documentos y secuencias se
          analiza solo la primera página o imagen. En PSD se usa la vista
          compuesta.
        </p>
      </details>
      {files.length > 0 && (
        <ul className="readings" aria-label="Última carga" aria-live="polite">
          {files.map(({ name, result, error }, i) => (
            <li key={i} className={result ? "" : "readFailed"}>
              {result ? (
                <img src={result.preview} alt="" />
              ) : (
                <FileWarning size={22} />
              )}
              <div>
                <strong>{name}</strong>
                {result ? (
                  <>
                    <span className={result.review ? "checkRead" : "readOK"}>
                      {result.review ? (
                        <CircleAlert size={14} />
                      ) : (
                        <CheckCircle2 size={14} />
                      )}
                      {result.format} ·{" "}
                      {result.review ? "Revisa la lectura" : "Texto extraído"}
                    </span>
                    {result.fields &&
                      Object.entries(result.fields).map(([key, value]) => (
                        <small key={key}>
                          {names[key] ?? key} · {value}
                        </small>
                      ))}
                    {result.review && (
                      <small>{result.reasons.join(" · ")}</small>
                    )}
                    {result.text && (
                      <details>
                        <summary>Ver texto original</summary>
                        <p>{result.text}</p>
                      </details>
                    )}
                  </>
                ) : (
                  <small>{error}</small>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
