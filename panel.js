import {publicKey} from './config.js';
import {cargarCatalogo,revisar} from './catalogo.js';
const host='https://vqsxfjmotiucipysfmux.supabase.co';
const root=document.querySelector('#app'), notice=document.querySelector('#notice'), salir=document.querySelector('#salir');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let acceso=null, demo=false, generacion=0, listado=[], temporizador, indice, catalogoPendiente;
const alumnosDemo=[{alumno_id:'uno',apodo:'Alumno de muestra A'},{alumno_id:'dos',apodo:'Alumno de muestra B'}];
const ejemplo={ejercicio:'Sentadilla con barra',ejercicio_id:'sentadilla_barra',series:3,reps_min:10,reps_max:8,rir:2};
function muestra(id){
 const e=id==='uno'?ejemplo:{...ejemplo,ejercicio:'Sentadilla',reps_min:6};
 return {alumno:{id},sesiones_recientes:[{fecha:'2026-12-09',titulo:'Fuerza',ejercicios:[{ejercicio:e.ejercicio,series:[{kg:20,reps:8,rir:2}]}]}],proximos_dias:[{fecha:'2026-12-14',foco:'Fuerza',ejercicios:[e]}],alertas:[],asistencia_14_dias:{hechas:2,planificadas:3}};
}
function vista(html){generacion++; root.innerHTML=html; notice.textContent=''; salir.hidden=!acceso&&!demo;return generacion}
function login(){
 acceso=null;demo=false;listado=[];clearTimeout(temporizador);
 vista('<h1>Panel del entrenador</h1><p>Ingresa con el correo de tu cuenta Entreno para revisar a tus alumnos vinculados.</p><form id="login"><label>Correo de Entreno<input name="correo" type="email" autocomplete="email" required></label><button class="primary">Recibir código</button></form><p><button id="demo">Explorar con datos ficticios</button></p>');
 root.querySelector('#demo').onclick=()=>{demo=true;lista()};
 root.querySelector('form').onsubmit=async ev=>{
  ev.preventDefault(); const email=ev.target.correo.value.trim(), turno=generacion;ev.submitter.disabled=true;
  try{await api('/auth/v1/otp',{email,create_user:false});if(turno===generacion) codigo(email)}
  catch{if(turno===generacion){notice.textContent='No se pudo solicitar el código. Revisa el correo o vuelve a intentar.';ev.submitter.disabled=false}}
 };
}
async function api(path,body,token){
 const r=await fetch(host+path,{method:body?'POST':'GET',credentials:'omit',cache:'no-store',headers:{apikey:publicKey,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok){const error=Error('Solicitud rechazada');error.status=r.status;throw error}
 const content=await r.text();return content?JSON.parse(content):{};
}
function codigo(email){
 vista('<h1>Confirma tu cuenta</h1><form><label>Código recibido por correo<input name="otp" inputmode="numeric" autocomplete="one-time-code" required></label><button class="primary">Entrar</button></form><p><button id="volver">Volver</button></p>');
 root.querySelector('#volver').onclick=login;
 root.querySelector('form').onsubmit=async ev=>{
  ev.preventDefault();const turno=generacion;ev.submitter.disabled=true;
  try{const s=await api('/auth/v1/verify',{email,token:ev.target.otp.value.trim(),type:'email'});if(turno!==generacion)return;
   if(!s.access_token||!s.user?.id)throw Error();acceso={token:s.access_token,uid:s.user.id};
   temporizador=setTimeout(login,Math.max(0,(s.expires_in-5)*1000));lista()}
  catch{if(turno===generacion){notice.textContent='Código inválido o vencido. Puedes volver y pedir otro.';ev.submitter.disabled=false}}
 };
}
salir.onclick=()=>{const token=acceso?.token;login();if(token)api('/auth/v1/logout?scope=local',{},token).catch(()=>{})};
window.addEventListener('pagehide',login);
async function vinculos(){
 const todos=[];let pagina=0;
 while(true){
  const q=new URLSearchParams({select:'alumno_id,apodo',entrenador_id:'eq.'+acceso.uid,estado:'eq.activo',order:'alumno_id.asc',limit:'100',offset:String(pagina*100)});
  const filas=await api('/rest/v1/entrenador_alumnos?'+q,null,acceso.token);todos.push(...filas);
  if(filas.length<100)return todos;pagina++;
 }
}
function errorVista(e,turno,reintentar){
 if(turno!==generacion)return;
 if(e.status===401){login();notice.textContent='La sesión venció. Vuelve a entrar.';return}
 vista('<h1>'+ (e.status===403?'Sin acceso a esta ficha':'No se pudo cargar la vista')+'</h1><button id="retry">Volver a alumnos</button>');
 root.querySelector('#retry').onclick=reintentar;
}
const titulo=()=>demo?'<strong class="demo">Demostración con datos ficticios</strong>':'';
const nombre=(a,i)=>a.apodo || 'Alumno vinculado '+(i+1);
async function lista(){
 const turno=vista(titulo()+'<h1>Alumnos vinculados</h1><p>Cargando vínculos…</p>');listado=[];
 try{
  const filas=demo?alumnosDemo:await vinculos();if(turno!==generacion)return;listado=filas;
  vista(titulo()+'<h1>Alumnos vinculados</h1><p>'+filas.length+' vínculos activos</p>'+filas.map((a,i)=>'<article class="card row"><h3>'+esc(nombre(a,i))+'</h3><button data-i="'+i+'">Revisar ficha</button></article>').join('')+(!filas.length?'<p>Los vínculos aceptados en Entreno aparecerán aquí.</p>':'')+'<button id="refresh">Actualizar vínculos</button>');
  root.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>detalle(Number(b.dataset.i)));
  root.querySelector('#refresh').onclick=lista;
 }catch(e){errorVista(e,turno,lista)}
}
function prescripcion(e){return [e.series!=null?e.series+' series':null,e.reps_min!=null?[e.reps_min,e.reps_max].filter(x=>x!=null).join(' a ')+' reps':null,e.rir!=null?'RIR '+e.rir:null,e.kg!=null?e.kg+' kg':null].filter(Boolean).join(' · ')}
const metric=(v,l)=>'<div class="metric"><b>'+esc(v)+'</b>'+esc(l)+'</div>';
async function detalle(i){
 const a=listado[i];if(!a)return;
 const turno=vista(titulo()+'<button id="back">Volver a alumnos</button><h1>'+esc(nombre(a,i))+'</h1><p>Cargando ficha…</p>');root.querySelector('#back').onclick=lista;
 try{
  const d=demo?muestra(a.alumno_id):await api('/functions/v1/entrenador?alumno='+encodeURIComponent(a.alumno_id),null,acceso.token);
  if(turno!==generacion)return;
  if(d.alumno?.id!==a.alumno_id)throw Error('Ficha inesperada');
  if(!indice){try{catalogoPendiente ||= cargarCatalogo();indice=await catalogoPendiente}catch{catalogoPendiente=null}}
  if(turno!==generacion)return;
  pintar(d,nombre(a,i));
 }catch(e){errorVista(e,turno,lista)}
}
function pintar(d,n){
 const dias=d.proximos_dias||[],sesiones=d.sesiones_recientes||[],asistencia=d.asistencia_14_dias||{};
 const revisiones=dias.flatMap(dia=>(dia.ejercicios||[]).map(e=>({e,dia,...revisar(e,indice)})));
 const total=revisiones.reduce((s,r)=>s+r.hallazgos.length,0);
 const plan=revisiones.map((r,i)=>'<details><summary>'+esc(r.dia.fecha)+' · '+esc(r.e.ejercicio)+'</summary><p>'+esc(prescripcion(r.e))+'</p>'+r.hallazgos.map(([k,v])=>'<p><b>'+k+'</b> · '+esc(v)+'</p>').join('')+(r.ficha?.pasos.length?'<h3>Técnica asociada</h3><ol>'+r.ficha.pasos.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol>':'')+'<button data-review="'+i+'">Preparar corrección</button></details>').join('');
 const historial=sesiones.map(s=>'<details><summary>'+esc(s.fecha)+' · '+esc(s.titulo||'Sesión')+'</summary>'+s.ejercicios.map(e=>'<p><b>'+esc(e.ejercicio)+'</b><br>'+esc((e.series||[]).map(v=>[v.kg!=null?v.kg+' kg':null,v.reps!=null?v.reps+' reps':null,v.rir!=null?'RIR '+v.rir:null,v.seg!=null?v.seg+' s':null,v.m!=null?v.m+' m':null].filter(Boolean).join(' · ')).join(' / '))+(e.pedido?'<br>Planificado: '+esc(prescripcion(e.pedido)):'')+'</p>').join('')+'</details>').join('');
 vista(titulo()+'<button id="back">Volver a alumnos</button><h1>'+esc(d.alumno.nombre||n)+'</h1><div class="metrics">'+metric(asistencia.hechas==null?'Sin datos':asistencia.hechas+' / '+asistencia.planificadas,'Asistencia en 14 días')+metric(sesiones.length,'Sesiones disponibles')+metric(total,'Puntos de revisión')+'</div>'+(d.alertas||[]).map(x=>'<p>'+esc(x.texto)+'</p>').join('')+'<h2>Revisión del plan</h2>'+(!indice?'<p>Catálogo no disponible. Nombres y tutoriales pendientes de revisión.</p>':'')+(plan||'<p>Sin días planificados disponibles.</p>')+'<section id="preview"></section><h2>Historial reciente</h2>'+(historial||'<p>Sin sesiones disponibles.</p>'));
 root.querySelector('#back').onclick=lista;
 root.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>borrador(revisiones[Number(b.dataset.review)]));
}
function borrador(r){
 const box=root.querySelector('#preview');
 box.innerHTML='<h2>Borrador de corrección</h2><p>'+esc(r.dia.fecha)+' · '+esc(r.e.ejercicio)+'</p><form><label>Tipo<select name="tipo"><option>Reglas</option><option>Nombre</option><option>Tutorial</option></select></label><label>Corrección propuesta<textarea name="cambio" required maxlength="1500"></textarea></label><button>Previsualizar</button></form><div id="diff" role="status"></div>';box.scrollIntoView({block:'center'});box.querySelector('select').focus();
 const f=box.querySelector('form'),diff=box.querySelector('#diff');f.oninput=()=>diff.replaceChildren();
 f.onsubmit=ev=>{ev.preventDefault();const antes={Reglas:prescripcion(r.e),Nombre:r.e.ejercicio,Tutorial:r.ficha?.pasos.join(' ')||'Sin pasos disponibles'};
 diff.innerHTML='<div class="card"><h3>Vista previa · '+esc(f.tipo.value)+'</h3><p>Actual</p><pre>'+esc(antes[f.tipo.value])+'</pre><p>Propuesto</p><pre>'+esc(f.cambio.value)+'</pre><small>Borrador local. Se descarta al salir de esta ficha.</small></div>'};
}
login();
