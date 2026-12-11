import {actividad,graficoActividad,progreso} from './graficos.js';
import {cargarCatalogo,revisar} from './catalogo.js';
const appEntreno='https://franciscokirhman.github.io/entreno-beta/app/';
let nube;
const fragmento=new URLSearchParams(location.hash.slice(1));
let invitacion=fragmento.get('vinculo');
if(invitacion && !/^[A-Z2-9]{8}$/.test(invitacion)) invitacion=null;
if(fragmento.has('vinculo')) history.replaceState(null,'',location.pathname+location.search);

const revisados=new Map();
const root=document.querySelector('#app'), notice=document.querySelector('#notice'), salir=document.querySelector('#salir');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let acceso=null, demo=false, generacion=0, listado=[], temporizador, indice, catalogoPendiente;
const alumnosDemo=[{alumno_id:'uno',apodo:'Alumno de muestra A'},{alumno_id:'dos',apodo:'Alumno de muestra B'}];
const ejemplo={ejercicio:'Sentadilla con barra',ejercicio_id:'sentadilla_barra',series:3,reps_min:10,reps_max:8,rir:2};
function muestra(id){
 const e=id==='uno'?ejemplo:{...ejemplo,ejercicio:'Sentadilla',reps_min:6};
 return {alumno:{id},sesiones_recientes:[9,6,3].map((dia,i)=>({fecha:'2026-12-0'+dia,titulo:'Fuerza',ejercicios:[{ejercicio:e.ejercicio,ejercicio_id:e.ejercicio_id,pedido:{series:3,reps_min:6,reps_max:10},series:Array.from({length:i===2?2:3},()=>({kg:24-i*2,reps:10-i,rir:2}))}]})),proximos_dias:[{fecha:'2026-12-14',foco:'Fuerza',ejercicios:[e]}],alertas:[],asistencia_14_dias:{hechas:2,planificadas:3}};
}
function vista(html){generacion++; root.innerHTML=html; notice.textContent=''; salir.hidden=!acceso&&!demo;return generacion}
function login(){
 acceso=null;demo=false;listado=[];revisados.clear();clearInterval(temporizador);
 vista('<h1>Panel del entrenador</h1><p>Usa la cuenta que ya tienes abierta en Entreno en este navegador.</p><button class="primary" id="continuar">Continuar con mi cuenta Entreno</button><p><a href="'+appEntreno+'" target="_blank" rel="noopener">Abrir mi cuenta en Entreno</a></p><button id="demo">Explorar con datos ficticios</button>');
 root.querySelector('#demo').onclick=()=>{demo=true;lista()};
 root.querySelector('#continuar').onclick=async ev=>{
  const b=ev.currentTarget, turno=generacion;b.disabled=true;
  try{
   nube ||= await import(appEntreno+'nube.js');
   const ok=await nube.iniciar();
   if(turno!==generacion)return;
   if(!ok || !nube.conectado()){notice.textContent='Abre tu cuenta en Entreno en este navegador y vuelve a continuar.';return}
   acceso={uid:nube.usuarioId()};temporizador=setInterval(comprobarCuenta,1000);
   if(!invitacion && new URLSearchParams(location.search).get("vista")==="mi-cuenta")await miCuenta();else await lista();
  }catch{if(turno===generacion)notice.textContent='No se pudo abrir la sesión de Entreno. Vuelve a intentar.'}
  finally{b.disabled=false}
 };
}
function comprobarCuenta(){
 if(acceso && nube?.usuarioId()!==acceso.uid){login();return false}
 return true;
}
salir.onclick=login;
window.addEventListener('pagehide',login);
window.addEventListener('storage',ev=>{if(acceso && (ev.key===null || ev.key.includes('perfil') || ev.key.startsWith('entreno-sesion') && !ev.newValue))login()});
async function vinculos(){
 const datos=await nube.misVinculosEntrenador();
 return datos.alumnos.map(a=>({alumno_id:a.id,apodo:a.nombre}));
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
  const filas=demo?alumnosDemo:await vinculos();if(turno!==generacion || !comprobarCuenta())return;listado=filas;
  const activos=new Set(filas.map(a=>a.alumno_id));for(const id of revisados.keys())if(!activos.has(id))revisados.delete(id);
  const totales=Array(7).fill(0);for(const dias of revisados.values()) dias.forEach((n,i)=>totales[i]+=n);
  vista(titulo()+'<h1>Alumnos vinculados</h1><p>'+filas.length+' vínculos activos</p>'+(acceso?'<p>Cuenta Entreno · '+esc(nube.correo())+'</p>':'')+(revisados.size?'<h2>Distribución del grupo revisado</h2><p>'+revisados.size+' de '+filas.length+' alumnos · últimas sesiones disponibles por ficha abierta en esta visita.</p>'+graficoActividad(totales,esc):'')+filas.map((a,i)=>'<article class="card row"><h3>'+esc(nombre(a,i))+'</h3><button data-i="'+i+'">Revisar ficha</button></article>').join('')+(!filas.length?'<p>Entreno devolvió una lista vacía para la cuenta indicada arriba. Puedes contrastarla en Perfil → Entrenador → Soy entrenador.</p>':'')+'<button id="refresh">Actualizar vínculos</button>'+(filas.length?'<p><button id="grupo">Ver actividad de todo el grupo</button></p><section id="actividadGrupo" aria-live="polite"></section>':'' ));
  root.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>detalle(Number(b.dataset.i)));
  root.querySelector('#refresh').onclick=lista;
  if(acceso){
   const b=document.createElement('button');b.className='primary';b.textContent='Mi historial y mi plan';b.onclick=miCuenta;
   root.querySelector('h1').after(b);gestionarVinculos(activos);
  }

  const boton=root.querySelector('#grupo');
  if(boton)boton.onclick=async()=>{
   const turno=generacion, box=root.querySelector('#actividadGrupo');boton.disabled=true;
   try{
    const resumen=demo?{alumnos:filas.map(a=>({id:a.alumno_id,nombre:a.apodo,asistencia_14_dias:muestra(a.alumno_id).asistencia_14_dias}))}:await nube.panelEntrenador();
    if(turno!==generacion || !comprobarCuenta())return;
    const permitidos=resumen.alumnos.filter(a=>activos.has(a.id));
    const disponibles=permitidos.filter(a=>a.asistencia_14_dias);
    const max=Math.max(1,...disponibles.flatMap(a=>[a.asistencia_14_dias.hechas,a.asistencia_14_dias.planificadas]));
    box.innerHTML='<h2>Asistencia del grupo en 14 días</h2><p>'+disponibles.length+' de '+filas.length+' vínculos con resumen disponible.</p>'+disponibles.map(a=>{
     const v=a.asistencia_14_dias;
     return '<article class="card"><h3>'+esc(a.nombre)+'</h3><div class="barra"><span>Hechas</span><meter max="'+max+'" value="'+Number(v.hechas)+'"></meter><b>'+esc(v.hechas)+'</b></div><div class="barra"><span>Planificadas</span><meter max="'+max+'" value="'+Number(v.planificadas)+'"></meter><b>'+esc(v.planificadas)+'</b></div></article>';
    }).join('');
   }catch(e){if(turno===generacion){box.textContent='No se pudo cargar el resumen del grupo.';boton.disabled=false}}
  };
 }catch(e){errorVista(e,turno,lista)}
}
function prescripcion(e){return [e.series!=null?e.series+' series':null,e.reps_min!=null?[e.reps_min,e.reps_max].filter(x=>x!=null).join(' a ')+' reps':null,e.rir!=null?'RIR '+e.rir:null,e.kg!=null?e.kg+' kg':null].filter(Boolean).join(' · ')}
const metric=(v,l)=>'<div class="metric"><b>'+esc(v)+'</b>'+esc(l)+'</div>';
async function detalle(i){
 const a=listado[i];if(!a)return;
 const turno=vista(titulo()+'<button id="back">Volver a alumnos</button><h1>'+esc(nombre(a,i))+'</h1><p>Cargando ficha…</p>');root.querySelector('#back').onclick=lista;
 try{
  const d=demo?muestra(a.alumno_id):await nube.panelEntrenador(a.alumno_id);
  if(turno!==generacion)return;
  if(d.alumno?.id!==a.alumno_id)throw Error('Ficha inesperada');
  if(!indice){try{catalogoPendiente ||= cargarCatalogo();indice=await catalogoPendiente}catch{catalogoPendiente=null}}
  if(turno!==generacion)return;
  if(!comprobarCuenta())return;revisados.set(a.alumno_id,actividad(d.sesiones_recientes||[]));pintar(d,nombre(a,i));
 }catch(e){errorVista(e,turno,lista)}
}
function pintar(d,n){
 const dias=d.proximos_dias||[],sesiones=d.sesiones_recientes||[],asistencia=d.asistencia_14_dias||{};
 const revisiones=dias.flatMap(dia=>(dia.ejercicios||[]).map(e=>({e,dia,...revisar(e,indice)})));
 const total=revisiones.reduce((s,r)=>s+r.hallazgos.length,0);
 const plan=revisiones.map((r,i)=>'<details><summary>'+esc(r.dia.fecha)+' · '+esc(r.e.ejercicio)+'</summary><p>'+esc(prescripcion(r.e))+'</p>'+r.hallazgos.map(([k,v])=>'<p><b>'+k+'</b> · '+esc(v)+'</p>').join('')+(r.ficha?.pasos.length?'<h3>Técnica asociada</h3><ol>'+r.ficha.pasos.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol>':'')+'<button data-review="'+i+'">Preparar corrección</button> <button data-planificar="'+i+'">Planificar ajuste</button></details>').join('');
 const historial=sesiones.map(s=>'<details><summary>'+esc(s.fecha)+' · '+esc(s.titulo||'Sesión')+'</summary>'+s.ejercicios.map(e=>'<p><b>'+esc(e.ejercicio)+'</b><br>'+esc((e.series||[]).map(v=>[v.kg!=null?v.kg+' kg':null,v.reps!=null?v.reps+' reps':null,v.rir!=null?'RIR '+v.rir:null,v.seg!=null?v.seg+' s':null,v.m!=null?v.m+' m':null].filter(Boolean).join(' · ')).join(' / '))+(e.pedido?'<br>Planificado: '+esc(prescripcion(e.pedido)):'')+'</p>').join('')+'</details>').join('');
 vista(titulo()+'<button id="back">Volver a alumnos</button><h1>'+esc(d.alumno.nombre||n)+'</h1><div class="metrics">'+metric(asistencia.hechas==null?'Sin datos':asistencia.hechas+' / '+asistencia.planificadas,'Asistencia en 14 días')+metric(sesiones.length,'Sesiones disponibles')+metric(total,'Puntos de revisión')+'</div>'+(d.alertas||[]).map(x=>'<p>'+esc(x.texto)+'</p>').join('')+graficoActividad(actividad(sesiones),esc)+'<section id="progreso"></section><section id="instrucciones"></section><h2>Revisión del plan</h2>'+(!indice?'<p>Catálogo no disponible. Nombres y tutoriales pendientes de revisión.</p>':'')+(plan||'<p>Sin días planificados disponibles.</p>')+'<section id="preview"></section><h2>Historial reciente</h2>'+(historial||'<p>Sin sesiones disponibles.</p>'));
 root.querySelector('#back').onclick=lista;
 progreso(sesiones,root.querySelector('#progreso'),esc);instrucciones(d);
 root.querySelectorAll('[data-planificar]').forEach(b=>b.onclick=()=>planificar(revisiones[Number(b.dataset.planificar)]));
 root.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>borrador(revisiones[Number(b.dataset.review)]));
}
function instrucciones(d){
 const box=root.querySelector('#instrucciones');
 const instrucciones=d.instrucciones||[];
 box.innerHTML='<h2>Instrucciones del entrenador</h2>'+instrucciones.map(i=>'<p>'+esc(i.texto)+' · '+esc(i.fecha||i.alcance)+'</p>').join('')+'<form><label>Indicación para la IA del alumno<textarea required minlength="3" maxlength="600" name="texto"></textarea></label><label>Vigencia<select name="alcance"><option value="proxima_sesion">Próxima sesión</option><option value="siempre">Hasta que se retire</option></select></label><button>Revisar indicación</button><div class="confirmar" role="status"></div></form>';
 const f=box.querySelector('form'),zona=f.querySelector('.confirmar');
 f.oninput=()=>zona.replaceChildren();
 f.onsubmit=ev=>{
  ev.preventDefault();
  const texto=f.texto.value.trim(), alcance=f.alcance.value;
  const fecha=alcance==='fecha'?f.alcance.selectedOptions[0].dataset.fecha:null;
  if(texto.length<3)return;
  zona.innerHTML='<p>'+esc(texto)+'</p><p>La recibirá la IA de '+esc(d.alumno.nombre||'este alumno')+'. El alumno puede verla en su perfil.</p><button type="button">Confirmar instrucción</button>';
  zona.querySelector('button').onclick=async()=>{
   if(!comprobarCuenta())return;
   const turno=generacion;f.querySelectorAll('button,textarea,select').forEach(el=>el.disabled=true);
   try{
    if(!demo)await nube.dejarInstruccion({alumno:d.alumno.id,texto,alcance,fecha});
    if(turno!==generacion||!comprobarCuenta())return;
    d.instrucciones=[{texto,alcance,fecha},...instrucciones];instruccionesActualizadas();
   }catch(e){if(turno===generacion){if(e.status===403 || e.status===401){errorVista(e,turno,lista);return}zona.textContent='No se pudo confirmar el resultado. Vuelve a abrir la ficha para revisar las instrucciones antes de reenviar.'}}
  };
 };
 function instruccionesActualizadas(){pintar(d,d.alumno.nombre||listado.find(a=>a.alumno_id===d.alumno.id)?.apodo);notice.textContent=demo?'Instrucción simulada.':'Instrucción guardada.'}
}
function planificar({dia,e}){
 const box=root.querySelector('#preview');
 box.innerHTML='<h2>Planificar ajuste</h2><p>'+esc(dia.fecha)+' · '+esc(e.ejercicio)+'</p><p>Plan actual: '+esc(prescripcion(e))+'</p><form><label>Series<input required type="number" name="series" min="1" step="1"></label><label>Repeticiones por serie<input required type="number" name="reps" min="1" step="1"></label><label>Carga en kg (opcional)<input type="number" name="carga" min="0" step="any"></label><button>Preparar indicación</button></form>';
 const form=box.querySelector('form');
 form.series.value=e.series??'';form.reps.value=e.reps_min??'';form.carga.value=e.kg??'';
 form.onsubmit=ev=>{
  ev.preventDefault();
  const instruccion=root.querySelector('#instrucciones form');
  instruccion.texto.value='Para la sesión del '+dia.fecha+', propongo ajustar '+e.ejercicio+' a '+form.series.value+' series de '+form.reps.value+' repeticiones'+(form.carga.value?' con '+form.carga.value+' kg':'')+'.';
  let opcion=instruccion.alcance.querySelector('[value="fecha"]');
  if(!opcion){opcion=document.createElement('option');opcion.value='fecha';instruccion.alcance.add(opcion)}
  opcion.textContent='El '+dia.fecha;opcion.dataset.fecha=dia.fecha;instruccion.alcance.value='fecha';
  instruccion.requestSubmit();instruccion.scrollIntoView({block:'center'});
 };
 box.scrollIntoView({block:'center'});form.series.focus();
}
function borrador(r){
 const box=root.querySelector('#preview');
 box.innerHTML='<h2>Borrador de corrección</h2><p>'+esc(r.dia.fecha)+' · '+esc(r.e.ejercicio)+'</p><form><label>Tipo<select name="tipo"><option>Reglas</option><option>Nombre</option><option>Tutorial</option></select></label><label>Corrección propuesta<textarea name="cambio" required maxlength="1500"></textarea></label><button>Previsualizar</button></form><div id="diff" role="status"></div>';box.scrollIntoView({block:'center'});box.querySelector('select').focus();
 const f=box.querySelector('form'),diff=box.querySelector('#diff');f.oninput=()=>diff.replaceChildren();
 f.onsubmit=ev=>{ev.preventDefault();const antes={Reglas:prescripcion(r.e),Nombre:r.e.ejercicio,Tutorial:r.ficha?.pasos.join(' ')||'Sin pasos disponibles'};
 diff.innerHTML='<div class="card"><h3>Vista previa · '+esc(f.tipo.value)+'</h3><p>Actual</p><pre>'+esc(antes[f.tipo.value])+'</pre><p>Propuesto</p><pre>'+esc(f.cambio.value)+'</pre><small>Borrador local. Se descarta al salir de esta ficha.</small></div>'};
}
login();

function gestionarVinculos(activos){
 const zona=document.createElement('section');
 root.querySelector('#refresh').before(zona);
 const boton=(texto,accion)=>{
  const b=document.createElement('button');b.type='button';b.textContent=texto;zona.append(b);
  b.onclick=async()=>{
   if(!comprobarCuenta())return;
   const turno=generacion;
   for(const el of zona.querySelectorAll('button'))el.disabled=true;
   try{await accion(()=>generacion===turno && comprobarCuenta())}
   catch(e){if(generacion===turno)notice.textContent=e.message||'No se pudo completar el vínculo. Actualiza para comprobarlo.'}
   finally{for(const el of zona.querySelectorAll('button'))el.disabled=false}
  };
 };
 if(invitacion){
  const texto=document.createElement('p');texto.textContent='Tienes una invitación de alumno. Acéptala si recibiste este enlace directamente de esa persona.';zona.append(texto);
  boton('Añadir al alumno que me invitó',async vigente=>{
   await nube.canjearCodigoEntrenador(invitacion);
   if(vigente()){invitacion=null;await lista()}
  });
  return;
 }
 const preparar=async(propio,vigente)=>{
  const {QUE_VE_EL_ENTRENADOR:aviso,VERSION_CONSENTIMIENTO_ENTRENADOR:version}=await import(appEntreno+'../nucleo/panel-entrenador.js');
  if(!vigente())return;
  zona.replaceChildren();
  const texto=document.createElement('p');
  texto.textContent=propio?'Tu ficha aparecerá en el panel de esta misma cuenta.':'Solo tu entrenador debe recibir el enlace privado. Quien lo canjee con su cuenta pasará a ser tu entrenador.';
  zona.append(texto);
  for(const linea of ['Datos compartidos: '+aviso.ve.join('; '),'Datos excluidos: '+aviso.no_ve.join('; '),aviso.ademas]){
   const p=document.createElement('p');p.textContent=linea;zona.append(p);
  }
  boton(propio?'Activar mi ficha':'Crear mi enlace privado',async activo=>{
   const r=await nube.crearCodigoEntrenador(propio?'entrenador':'alumno',propio?null:version);
   if(!activo())return;
   if(propio){await nube.canjearCodigoEntrenador(r.codigo,version);if(activo())await lista();return}
   const url=new URL(location.pathname,location.origin);url.searchParams.set('v','vinculos1');url.hash=new URLSearchParams({vinculo:r.codigo}).toString();
   zona.replaceChildren();
   const label=document.createElement('label');label.textContent='Envía este enlace privado solo a tu entrenador. Sirve una vez y vence en siete días.';
   const input=document.createElement('input');input.readOnly=true;input.value=url.href;label.append(input);zona.append(label);
   boton('Copiar enlace',async()=>{try{await navigator.clipboard.writeText(input.value);notice.textContent='Enlace copiado.'}catch{input.focus();input.select();notice.textContent='Selecciona Copiar en este campo.'}});
  });
  boton('Cancelar',lista);
 };
 if(!activos.has(acceso.uid))boton('Ser mi propio entrenador',vigente=>preparar(true,vigente));
 boton('Compartir mi ficha con mi entrenador',vigente=>preparar(false,vigente));
}

async function miCuenta(){
 if(!acceso || !comprobarCuenta())return;
 const turno=vista('<button id="alumnos">Alumnos vinculados</button><h1>Mi historial y mi plan</h1><p>'+esc(nube.correo())+'</p><section id="sesionesPropias">Cargando sesiones…</section><section id="planPropio">Cargando plan…</section>');
 root.querySelector('#alumnos').onclick=lista;
 const vigente=()=>turno===generacion && comprobarCuenta();
 function seccion(id,titulo,cargar,mostrar){
  const caja=root.querySelector(id);
  async function leer(){
   caja.textContent='Cargando…';
   try{
    const data=await cargar();
    if(vigente())mostrar(caja,data);
   }catch{
    if(!vigente())return;
    caja.innerHTML='<h2>'+titulo+'</h2><p>No se pudo consultar esta parte de tu cuenta.</p><button>Reintentar</button>';
    caja.querySelector('button').onclick=leer;
   }
  }
  return leer();
 }
 await Promise.all([
  seccion('#sesionesPropias','Historial',()=>nube.cargarSesiones(),(caja,sesiones)=>{
   const ordenadas=[...sesiones].sort((a,b)=>b.fecha.localeCompare(a.fecha));
   const resumen=ordenadas.map(s=>{
    const grupos=new Map();
    for(const x of s.series||[]){
     const id=x.ejercicio_id||x.ejercicio_nombre;
     if(!grupos.has(id))grupos.set(id,{ejercicio_id:id,ejercicio:x.ejercicio_nombre||String(id||'Ejercicio').replaceAll('_',' '),series:[]});
     grupos.get(id).series.push({kg:x.carga_kg,reps:x.reps});
    }
    return {fecha:s.fecha,ejercicios:[...grupos.values()]};
   });
   caja.innerHTML='<h2>Historial sincronizado</h2><p>'+sesiones.length+' sesiones en tu cuenta de Entreno.</p>'+ (sesiones.length?'<div class="evolucion"></div>'+ordenadas.map((s,i)=>'<details><summary>'+esc(s.fecha)+' · '+esc(s.titulo||'Sesión')+'</summary>'+resumen[i].ejercicios.map(e=>'<p><b>'+esc(e.ejercicio)+'</b> · '+e.series.length+' series</p>').join('')+'</details>').join(''):'<p>El servidor devolvió el historial vacío. Los registros guardados solo en el teléfono o en el tablero anterior no se incluyen aquí.</p>');
   if(sesiones.length)progreso(resumen,caja.querySelector('.evolucion'),esc);
  }),
  seccion('#planPropio','Plan activo',()=>nube.cargarPlan(),(caja,plan)=>{
   caja.innerHTML='<h2>Mi plan activo</h2>'+(plan?'<p>'+esc(plan.objetivo||'')+' · Inicio '+esc(plan.inicio)+'</p>'+(plan.dias||[]).map(d=>'<details><summary>'+esc(d.fecha)+' · '+esc(d.foco||d.tipo||'Sesión')+'</summary>'+(d.ejercicios||[]).map(e=>'<p>'+esc(String(e.ejercicio_id||'Ejercicio').replaceAll('_',' '))+' · '+esc(prescripcion({...e,kg:e.carga_kg}))+'</p>').join('')+'</details>').join(''):'<p>Esta cuenta no tiene un plan activo en el servidor.</p>');
  })
 ]);
}
