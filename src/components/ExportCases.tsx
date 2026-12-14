import { useState } from "react";
import { Download,FileSpreadsheet,FileText,FileCode2 } from "lucide-react";
import {Modal} from "./ui";
import {apiUrl,headers} from "../services/api";
import {owner,type Data,type Case,type View} from "../domain/operations";

const formats=[["csv","CSV","Abrir en Excel o en una hoja de cálculo",FileSpreadsheet],["pdf","PDF","Informe paginado para leer o imprimir",FileText],["xml","XML","Datos estructurados para otros sistemas",FileCode2]] as const;
export default function ExportCases({rows,data,view}:{rows:Case[];data:Data;view:View}){
 const [snapshot,select]=useState<{rows:Case[];time:string;demo:boolean;stages:string[]}>(),[busy,wait]=useState(false),[error,fail]=useState("");
 async function save(format:string){
  if(!snapshot||busy)return;
  wait(true);fail("");
  try{
    const {stages,rows,time,demo}=snapshot;
    const response=await fetch(apiUrl("export/"+format),{method:"POST",credentials:"same-origin",headers:headers({"Content-Type":"application/json"}),body:JSON.stringify({time,demo,view,rows:rows.map(r=>({referencia:r.ref,cliente:r.client,archivo:r.file,responsable:owner(r),etapa:stages[r.idx],estado:r.state,exceso_horas:r.delay,credito_dias:r.credit,motivo:r.reason??""}))}),signal:AbortSignal.timeout(90000)});
    if(!response.ok) throw Error();
    const url=URL.createObjectURL(await response.blob());
    const a=document.createElement("a");a.download="AURA-CREA-"+time.slice(0,10)+"."+format;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);select(undefined);
  }catch{fail("No se pudo generar el archivo. Revisa la conexión y los datos seleccionados.")}finally{wait(false)}
 }
 return <><button className="btn" disabled={!rows.length} onClick={()=>{fail("");select({rows,stages:data.stages,time:data.time,demo:data.demo})}}><Download size={16}/>Exportar</button>
 {snapshot&&<Modal title="Exportar expedientes" close={()=>{if(!busy)select(undefined)}}>
 <p>{view} · {snapshot.rows.length} {snapshot.rows.length===1?"expediente":"expedientes"} · {snapshot.demo?"Simulación":"Uso interno"}</p>
 <p>Elige un formato para descargar la selección actual.</p>
 <div className="exportFormats">{formats.map(([key,label,hint,Icon])=><button key={key} disabled={busy} className="option" onClick={()=>save(key)}><Icon size={21}/><span><b>{label}</b><small>{hint}</small></span><Download size={16}/></button>)}</div>
 {busy&&<p role="status">Preparando archivo…</p>}{error&&<p role="alert">{error}</p>}</Modal>}</>
}
