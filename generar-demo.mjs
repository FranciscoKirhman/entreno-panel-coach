// Ejecutar con node generar-demo.mjs. El archivo resultante no usa red ni cuentas.
import {readFileSync,writeFileSync} from 'node:fs';
import {alumnosDemo,muestra,portada} from './demo.js';
import {agenda,mover} from './agenda.js';

const leer=nombre=>readFileSync(new URL(nombre,import.meta.url),'utf8');
const guardar=(nombre,s)=>writeFileSync(new URL(nombre,import.meta.url),s);
const ejemplo='2026-12-12';
const fichas=alumnosDemo.map((a,i)=>({i,nombre:a.apodo,d:muestra(a.alumno_id,ejemplo)}));
const caja={querySelectorAll:()=>[]};
agenda(caja,fichas,String,e=>e.series+' × '+e.reps_min+' a '+e.reps_max,null,ejemplo,false);
const calendario=caja.innerHTML.replace(/<button [^>]*data-dia="([^"]+)"[^>]*>/g,'<span class="fecha">')
 .replace(/<button[^>]*>[‹›]<\/button>/g,'').replace(/<div class="atajos">.*?<\/div>/,'')
 .replaceAll('</button>','</span>').replace(/<details open class="ciclo">.*?<\/details>/,'');
const base=portada(fichas,ejemplo,String).replace(/<button.*?<\/button>/g,'')
 .replace('<div class="agenda"></div>','<div class="agenda">'+calendario+'</div>');
const codigo=['agenda.js','graficos.js','demo.js'].map(f=>leer(f).replace(/^import .+$/gm,'').replace(/^export /gm,'')).join('\n');
function iniciar(){
 const principal=document.querySelector('main');
 const hoy=hoyChile();
 const grupo=alumnosDemo.map((a,i)=>({i,nombre:a.apodo,d:muestra(a.alumno_id,hoy)}));
 const texto=e=>e.series+' × '+e.reps_min+' a '+e.reps_max+' · RIR '+e.rir;
 function inicio(){
   principal.innerHTML=portada(grupo,hoy,String);
   principal.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>ficha(grupo[Number(b.dataset.i)],hoy));
   agenda(principal.querySelector('.agenda'),grupo,String,texto,ficha,hoy,true);
 }
 function ficha(a,fecha){
   principal.innerHTML='<button id="volver">Volver al grupo</button><h1>'+a.nombre+'</h1><div class="agenda"></div><div id="avance"></div>';
   document.querySelector('#volver').onclick=()=>{inicio();window.scrollTo(0,0)};
   agenda(principal.querySelector('.agenda'),[a],String,texto,null,fecha);
   progreso(a.d.sesiones_recientes,document.querySelector('#avance'),String);
   window.scrollTo(0,0);
 }
 inicio();
}
const html=`<!doctype html><html lang="es-CL"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<title>Entreno · Mi grupo</title><style>${leer('panel.css')}
.dias .fecha{display:block;min-height:44px;padding-top:4px}
</style><body><header><b>Entreno</b><span>Demostración · Solo lectura</span></header>
<main><p>Vista fija del 12 de diciembre de 2026. Abre el archivo en tu navegador para cambiar de fecha y revisar las fichas.</p>${base}</main>
<script>(()=>{${codigo}\n(${iniciar.toString()})();})();</script></body></html>`;
guardar('demostracion.html',html);
