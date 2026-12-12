import {alumnosDemo,muestra,portada} from './demo.js';
import {agenda,hoyChile,mover} from './agenda.js';
import {actividad,graficoActividad,progreso} from './graficos.js';
import {cargarCatalogo,revisar} from './catalogo.js';
const appEntreno='https://franciscokirhman.github.io/entreno-beta/app/';
let nube;

const revisados=new Map();
const root=document.querySelector('#app'), notice=document.querySelector('#notice'), salir=document.querySelector('#salir');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let acceso=null, demo=false, generacion=0, listado=[], temporizador, indice, catalogoPendiente;
const simuladas=new Map();
function abrirDemo(){
  demo=true;
  listado=alumnosDemo;
  const hoy=hoyChile();
  const fichas=listado.map((a,i)=>{
    if(!simuladas.has(a.alumno_id))simuladas.set(a.alumno_id,muestra(a.alumno_id,hoy));
    return {i,nombre:a.apodo,d:simuladas.get(a.alumno_id)};
  });
  vista(portada(fichas,hoy,esc));
  root.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>detalle(Number(b.dataset.i)));
  agenda(root.querySelector('.agenda'),fichas,esc,prescripcion,(a,f)=>detalle(a.i,f),hoy,true);
}
function vista(html){generacion++; root.innerHTML=html; notice.textContent=''; salir.hidden=!acceso&&!demo;return generacion}
let arranque;
async function conectar(){
 nube ||= await import(appEntreno+'nube.js');
 if(!arranque)arranque=nube.iniciar().catch(e=>{arranque=null;throw e});
 if(!await arranque){arranque=null;throw Error('Sin conexión')}
 return nube;
}
function login(){
 simuladas.clear();acceso=null;demo=false;listado=[];revisados.clear();clearInterval(temporizador);
 vista('<section class="ingreso"><small>ENTRENO　/　ENTRENADOR</small><h1>Tu grupo</h1><p>Entra con la cuenta de Google que ya tiene a tus alumnos vinculados.</p><button class="primary" id="google">Continuar con Google</button><button id="continuar">Usar sesión abierta de Entreno</button><details><summary>Instalar en el iPhone</summary><p>Abre esta página en Safari. En Compartir elige Agregar a inicio, activa Abrir como app web y toca Agregar. Entra desde el nuevo ícono.</p></details><p><a href="'+appEntreno+'" rel="noopener">Abrir Entreno</a></p><button id="demo">Ver demostración sin cuenta</button></section>');
 const botones=root.querySelectorAll('button');
 const entrar=async google=>{
  const turno=generacion;
  botones.forEach(b=>b.disabled=true);
  notice.textContent=google?'Preparando Google…':'Comprobando la sesión…';
  try{
   const cliente=await conectar();
   if(turno!==generacion)return;
   if(google){
    if(!(await cliente.proveedoresDisponibles()).google)throw Error('Proveedor');
    if(turno===generacion)await cliente.entrarCon('google');
    return;
   }
   if(!cliente.conectado()){notice.textContent='No hay sesión abierta. Toca Continuar con Google.';return}
   acceso={uid:cliente.usuarioId()};temporizador=setInterval(comprobarCuenta,1000);
   if(new URLSearchParams(location.search).get('vista')==='mi-cuenta')await miCuenta();else await lista();
  }catch(e){
   if(turno===generacion)notice.textContent=e.code==='acceso_retornado_fallido'?'No se completó el acceso. Intenta de nuevo en esta misma ventana.':'No se pudo iniciar sesión. Comprueba la conexión o abre Entreno para ingresar.';
  }finally{botones.forEach(b=>b.disabled=false)}
 };
 root.querySelector('#demo').onclick=abrirDemo;
 root.querySelector('#google').onclick=()=>entrar(true);
 root.querySelector('#continuar').onclick=()=>entrar(false);
 const query=new URLSearchParams(location.search);
 if(query.has('code')||query.has('error')||new URLSearchParams(location.hash.slice(1)).has('error'))entrar(false);
}
function comprobarCuenta(){
 if(acceso && nube?.usuarioId()!==acceso.uid){login();return false}
 return true;
}
salir.onclick=async()=>{
 if(!acceso||!confirm('¿Cerrar la sesión de Entreno? También afecta a la app de alumnos que usa esta cuenta.')){if(!acceso)login();return}
 const cliente=nube;
 login();
 try{await cliente.salir()}catch{notice.textContent='No se pudo cerrar la sesión en el servidor. Vuelve a intentarlo.'}
};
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
 if(demo)return abrirDemo();
 const turno=vista(titulo()+'<h1>Alumnos vinculados</h1><p>Cargando vínculos…</p>');listado=[];
 try{
  const filas=await vinculos();if(turno!==generacion || !comprobarCuenta())return;listado=filas;
  const activos=new Set(filas.map(a=>a.alumno_id));for(const id of revisados.keys())if(!activos.has(id))revisados.delete(id);
  const totales=Array(7).fill(0);for(const dias of revisados.values()) dias.forEach((n,i)=>totales[i]+=n);
  vista(titulo()+'<h1>Alumnos vinculados</h1><p>'+filas.length+' vínculos activos</p>'+(acceso?'<p>Cuenta Entreno · '+esc(nube.correo())+'</p>':'')+(revisados.size?'<h2>Distribución del grupo revisado</h2><p>'+revisados.size+' de '+filas.length+' alumnos · últimas sesiones disponibles por ficha abierta en esta visita.</p>'+graficoActividad(totales,esc):'')+filas.map((a,i)=>'<article class="card row"><h3>'+esc(nombre(a,i))+'</h3><button data-i="'+i+'">Revisar ficha</button></article>').join('')+(!filas.length?'<p>Entreno devolvió una lista vacía para la cuenta indicada arriba. Puedes contrastarla en Perfil → Entrenador → Soy entrenador.</p>':'')+'<button id="refresh">Actualizar vínculos</button>'+(filas.length?'<p><button id="grupo">Ver actividad de todo el grupo</button></p><section id="actividadGrupo" aria-live="polite"></section>':'' ));
  root.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>detalle(Number(b.dataset.i)));
  root.querySelector('#refresh').onclick=lista;
  if(!filas.length)root.querySelector('h1').insertAdjacentHTML('afterend','<p>Esta cuenta no tiene alumnos vinculados. Si ya los tenías, revisa el correo y elige la cuenta correcta en Google.</p>');
  if(acceso){
   const b=document.createElement('button');b.className='primary';b.textContent='Mi historial y mi plan';b.onclick=miCuenta;
   root.querySelector('h1').after(b);gestionarVinculos(activos);
  }

  if(filas.length){
   const bloque=document.createElement('section');
   bloque.innerHTML='<button class="primary">Abrir calendario del grupo</button><p>Consulta las fichas de todos los alumnos vinculados. Cada consulta queda registrada.</p><div class="agenda"></div>';
   root.querySelector('[data-i]').closest('article').before(bloque);
   const abrir=bloque.querySelector('button');
   abrir.onclick=async()=>{
    const turno=generacion, fichas=[];
    abrir.disabled=true;
    bloque.querySelector('.agenda').replaceChildren();
    for(const [i,a] of filas.entries()){
     if(turno!==generacion||!comprobarCuenta())return;
     bloque.querySelector('p').textContent='Consultando ficha '+(i+1)+' de '+filas.length+'…';
     try{
      const d=await nube.panelEntrenador(a.alumno_id);
      if(d.alumno?.id===a.alumno_id)fichas.push({i,d,nombre:nombre(a,i)});
     }catch(e){if(e.status===401)return errorVista(e,turno,lista)}
    }
    if(turno!==generacion||!comprobarCuenta())return;
    bloque.querySelector('p').textContent=fichas.length+' de '+filas.length+' fichas disponibles. Actualizar vuelve a consultar las fichas.';
    abrir.disabled=false;abrir.textContent='Actualizar calendario';
    if(fichas.length)agenda(bloque.querySelector('.agenda'),fichas,esc,prescripcion,(a,f)=>detalle(a.i,f),hoyChile(),true);
   };
  }
  const boton=root.querySelector('#grupo');
  if(boton)boton.onclick=async()=>{
   const turno=generacion, box=root.querySelector('#actividadGrupo');boton.disabled=true;
   try{
    const resumen=await nube.panelEntrenador();
    if(turno!==generacion || !comprobarCuenta())return;
    boton.disabled=false;boton.textContent='Actualizar actividad';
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
async function detalle(i,fecha){
 const a=listado[i];if(!a)return;
 const turno=vista(titulo()+'<button id="back">Volver a alumnos</button><h1>'+esc(nombre(a,i))+'</h1><p>Cargando ficha…</p>');root.querySelector('#back').onclick=lista;
 try{
  const d=demo?simuladas.get(a.alumno_id):await nube.panelEntrenador(a.alumno_id);
  if(turno!==generacion)return;
  if(d.alumno?.id!==a.alumno_id)throw Error('Ficha inesperada');
  if(!demo&&!indice){try{catalogoPendiente ||= cargarCatalogo();indice=await catalogoPendiente}catch{catalogoPendiente=null}}
  if(turno!==generacion)return;
  if(!comprobarCuenta())return;revisados.set(a.alumno_id,actividad(d.sesiones_recientes||[]));pintar(d,nombre(a,i),fecha);
 }catch(e){errorVista(e,turno,lista)}
}
function pintar(d,n,fecha){
 const dias=(d.proximos_dias||[]).filter(d=>!d.realizada),sesiones=d.sesiones_recientes||[],asistencia=d.asistencia_14_dias||{};
 const revisiones=dias.flatMap(dia=>(dia.ejercicios||[]).map(e=>({e,dia,...revisar(e,demo?null:indice)})));
 const total=revisiones.reduce((s,r)=>s+r.hallazgos.length,0);
 const plan=revisiones.map((r,i)=>'<details><summary>'+esc(r.dia.fecha)+' · '+esc(r.e.ejercicio)+'</summary><p>'+esc(prescripcion(r.e))+'</p>'+r.hallazgos.map(([k,v])=>'<p><b>'+esc(k)+'</b> · '+esc(v)+'</p>').join('')+(r.ficha?.pasos.length?'<h3>Técnica asociada</h3><ol>'+r.ficha.pasos.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol>':'')+'<button data-review="'+i+'">Preparar corrección</button> <button data-planificar="'+i+'">Planificar ajuste</button></details>').join('');
 const historial=sesiones.map(s=>'<details><summary>'+esc(s.fecha)+' · '+esc(s.titulo||'Sesión')+'</summary>'+(s.ejercicios||[]).map(e=>'<p><b>'+esc(e.ejercicio)+'</b><br>'+esc((e.series||[]).map(v=>[v.kg!=null?v.kg+' kg':null,v.reps!=null?v.reps+' reps':null,v.rir!=null?'RIR '+v.rir:null,v.seg!=null?v.seg+' s':null,v.m!=null?v.m+' m':null].filter(Boolean).join(' · ')).join(' / '))+(e.pedido?'<br>Planificado: '+esc(prescripcion(e.pedido)):'')+'</p>').join('')+'</details>').join('');
 vista(titulo()+'<button id="back">Volver a alumnos</button>'+(!demo?'<button id="estudio">Calendario y mesociclos</button>':'')+'<h1>'+esc(d.alumno.nombre||n)+'</h1><div class="metrics">'+metric(asistencia.hechas==null?'Sin datos':asistencia.hechas+' / '+asistencia.planificadas,'Asistencia en 14 días')+metric(sesiones.length,'Sesiones disponibles')+metric(total,'Puntos de revisión')+'</div>'+(d.alertas||[]).map(x=>'<p>'+esc(x.texto)+'</p>').join('')+ '<section class="agenda"></section><section id="preview"></section><section id="progreso"></section><details><summary>Indicaciones para el coach</summary><section id="instrucciones"></section></details><details><summary>Plan y técnica</summary>'+(!demo&&!indice?'<p>Catálogo no disponible. Nombres y tutoriales pendientes de revisión.</p>':'')+(plan||'<p>Sin días planificados disponibles.</p>')+'</details><details><summary>Historial y actividad</summary>'+graficoActividad(actividad(sesiones),esc)+(historial||'<p>Sin sesiones disponibles.</p>')+'</details>');
 root.querySelector('#back').onclick=lista;
 if(!demo)root.querySelector('#estudio').onclick=()=>{
   if(comprobarCuenta())location.assign('./estudio.html#'+encodeURIComponent(d.alumno.id));
 };
 root.querySelector('#preview').oninput=()=>{
   const f=root.querySelector('#instrucciones form');
   if(!f.dataset.enviando && f.elements.alcance.value==='fecha'){
    f.querySelector('.confirmar').textContent='Vuelve a revisar la propuesta después de editar.';
    f.elements.texto.value='';
   }
 };
 progreso(sesiones,root.querySelector('#progreso'),esc);instrucciones(d,n);
 agenda(root.querySelector('.agenda'),[{d,nombre:d.alumno.nombre||n}],esc,prescripcion,(_,fecha,e)=>{
   if(e)planificar({dia:{fecha},e});
   else prepararDia(fecha,d);
 },fecha);
 root.querySelectorAll('[data-planificar]').forEach(b=>b.onclick=()=>planificar(revisiones[Number(b.dataset.planificar)]));
 root.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>borrador(revisiones[Number(b.dataset.review)]));
}
function instrucciones(d,n){
 const box=root.querySelector('#instrucciones');
 const instrucciones=d.instrucciones||[];
 box.innerHTML='<h2>Instrucciones del entrenador</h2>'+instrucciones.map(i=>'<p>'+esc(i.texto)+' · '+esc(i.fecha||(i.alcance==='siempre'?'Hasta retirar':'Próxima sesión'))+'</p>').join('')+'<form><label>Indicación para la IA del alumno<textarea required minlength="3" maxlength="600" name="texto"></textarea></label><label>Vigencia<select name="alcance"><option value="proxima_sesion">Próxima sesión</option><option value="siempre">Hasta que se retire</option></select></label><button>Revisar indicación</button><div class="confirmar" role="status"></div></form>';
 const f=box.querySelector('form'),zona=f.querySelector('.confirmar');
 f.oninput=()=>zona.replaceChildren();
 f.onsubmit=ev=>{
  ev.preventDefault();
  const texto=f.elements.texto.value.trim(), alcance=f.elements.alcance.value;
  const fecha=alcance==='fecha'?f.elements.alcance.selectedOptions[0].dataset.fecha:null;
  zona.replaceChildren();
  if(texto.length<3||texto.length>600||fecha&&fecha<hoyChile()){zona.textContent='Revisa el día y escribe entre 3 y 600 caracteres.';return}
  zona.innerHTML='<p>'+esc(texto)+'</p><p>La recibirá la IA de '+esc(d.alumno.nombre||n)+'. Vigencia · '+esc(f.elements.alcance.selectedOptions[0].textContent)+'. El alumno podrá verla. Su plan no cambia automáticamente.</p><button type="button">Confirmar instrucción</button>';
  zona.querySelector('button').onclick=async()=>{
   if(!comprobarCuenta()||!f.isConnected||f.dataset.enviando)return;
   f.dataset.enviando='1';root.querySelectorAll('#preview input,#preview button,#preview textarea').forEach(el=>el.disabled=true);
   const turno=generacion;f.querySelectorAll('button,textarea,select').forEach(el=>el.disabled=true);
   try{
    if(!demo)await nube.dejarInstruccion({alumno:d.alumno.id,texto,alcance,fecha});
    if(turno!==generacion||!comprobarCuenta())return;
    d.instrucciones=[{texto,alcance,fecha},...instrucciones];instruccionesActualizadas(fecha);
   }catch(e){if(turno===generacion){if(e.status===403 || e.status===401){errorVista(e,turno,lista);return}zona.innerHTML='<button type="button">Volver a consultar la ficha</button>';zona.querySelector('button').onclick=()=>detalle(listado.findIndex(a=>a.alumno_id===d.alumno.id),fecha);zona.prepend('No se pudo confirmar el resultado. Vuelve a abrir la ficha para revisar las instrucciones antes de reenviar. ')}}
  };
 };
 function instruccionesActualizadas(fecha){pintar(d,n,fecha);notice.textContent=demo?'Instrucción simulada.':'Instrucción guardada.'}
}
function prepararDia(fecha,d){
 const box=root.querySelector('#preview');
 if(!puedeEditar(box))return;
 const actuales=(d.proximos_dias||[]).filter(x=>x.fecha===fecha).flatMap(x=>x.ejercicios||[]);
 const opciones=[...new Set([...(demo?[]:indice?.values()||[])].map(x=>x.nombre))];
 box.innerHTML='<h2>Proponer sesión · '+esc(fecha)+'</h2><p>Prepara la indicación para la IA. El alumno decide si cambia su plan.</p><form><datalist id="ejercicios">'+opciones.map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist><div class="filas"></div><button type="button" id="sumar">Agregar ejercicio</button><label>Notas opcionales<textarea maxlength="600"></textarea></label><p role="status"></p><button class="primary">Revisar propuesta</button></form>';
 const form=box.querySelector('form'),filas=form.querySelector('.filas');
 function agregar(e={}){
  const fila=document.createElement('div');fila.className='card';
  fila.innerHTML='<label>Ejercicio<input required list="ejercicios" value="'+esc(e.ejercicio)+'"></label><label>Series, repeticiones, carga o duración<input required value="'+esc(prescripcion(e))+'"></label><button type="button">Quitar</button>';
  fila.querySelector('button').onclick=()=>{fila.remove();form.dispatchEvent(new Event('input',{bubbles:true}))};
  filas.append(fila);contar();
 }
 function contenido(){
  return [...filas.children].map(fila=>[...fila.querySelectorAll('input')].map(x=>x.value.trim()));
 }
 function contar(){
  const texto=[...contenido().map(par=>par.join(' · ')),form.querySelector('textarea').value.trim()].filter(Boolean).join(String.fromCharCode(10));
  form.querySelector('p').textContent=texto.length+' de 600 caracteres';
  form.querySelector('.primary').disabled=!filas.children.length||contenido().some(par=>par.some(x=>!x))||texto.length>600;
  return texto;
 }
 form.oninput=contar;
 form.querySelector('#sumar').onclick=()=>{agregar();form.dispatchEvent(new Event('input',{bubbles:true}))};
 (actuales.length?actuales:[{}]).forEach(agregar);
 form.onsubmit=ev=>{
  ev.preventDefault();
  const texto=contar();
  if(!form.querySelector('.primary').disabled)revisarDia(fecha,texto);
 };
 box.scrollIntoView({block:'start'});form.querySelector('input').focus();
}
function puedeEditar(box){
 const f=root.querySelector('#instrucciones form');
 if(f.dataset.enviando)return false;
 if((box.querySelector('form')||f.elements.texto.value.trim())&&!confirm('¿Descartar el borrador actual y empezar otro?'))return false;
 f.reset();f.querySelector('.confirmar').replaceChildren();
 return true;
}
function revisarDia(fecha,texto){
 root.querySelector('#instrucciones').closest('details').open=true;
 const f=root.querySelector('#instrucciones form');
 if(f.dataset.enviando)return;
 f.elements.texto.value=texto;
 let opcion=f.elements.alcance.querySelector('[value="fecha"]');
 if(!opcion){opcion=document.createElement('option');opcion.value='fecha';f.elements.alcance.add(opcion)}
 opcion.textContent='El '+fecha;opcion.dataset.fecha=fecha;f.elements.alcance.value='fecha';
 f.requestSubmit();f.scrollIntoView({block:'center'});
}
function planificar({dia,e}){
 const box=root.querySelector('#preview');
 if(!puedeEditar(box))return;
 box.innerHTML='<h2>Planificar ajuste</h2><p>'+esc(dia.fecha)+' · '+esc(e.ejercicio)+'</p><p>Plan actual: '+esc(prescripcion(e))+'</p><form><label>Series<input required type="number" name="series" min="1" step="1"></label><label>Repeticiones por serie<input required type="number" name="reps" min="1" step="1"></label><label>Carga en kg (opcional)<input type="number" name="carga" min="0" step="any"></label><button>Preparar indicación</button></form>';
 const form=box.querySelector('form');
 form.elements.series.value=e.series??'';form.elements.reps.value=e.reps_min??'';form.elements.carga.value=e.kg??'';
 form.onsubmit=ev=>{
  ev.preventDefault();
  revisarDia(dia.fecha,'Para la sesión del '+dia.fecha+', propongo ajustar '+e.ejercicio+' a '+form.elements.series.value+' series de '+form.elements.reps.value+' repeticiones'+(form.elements.carga.value?' con '+form.elements.carga.value+' kg':'')+'.');
 };
 box.scrollIntoView({block:'center'});form.elements.series.focus();
}
function borrador(r){
 const box=root.querySelector('#preview');
 if(!puedeEditar(box))return;
 box.innerHTML='<h2>Borrador de corrección</h2><p>'+esc(r.dia.fecha)+' · '+esc(r.e.ejercicio)+'</p><form><label>Tipo<select name="tipo"><option>Reglas</option><option>Nombre</option><option>Tutorial</option></select></label><label>Corrección propuesta<textarea name="cambio" required maxlength="1500"></textarea></label><button>Previsualizar</button></form><div id="diff" role="status"></div>';box.scrollIntoView({block:'center'});box.querySelector('select').focus();
 const f=box.querySelector('form'),diff=box.querySelector('#diff');f.oninput=()=>diff.replaceChildren();
 f.onsubmit=ev=>{ev.preventDefault();const antes={Reglas:prescripcion(r.e),Nombre:r.e.ejercicio,Tutorial:r.ficha?.pasos.join(' ')||'Sin pasos disponibles'};
 diff.innerHTML='<div class="card"><h3>Vista previa · '+esc(f.elements.tipo.value)+'</h3><p>Actual</p><pre>'+esc(antes[f.elements.tipo.value])+'</pre><p>Propuesto</p><pre>'+esc(f.elements.cambio.value)+'</pre><small>Borrador local. Se descarta al salir de esta ficha.</small></div>'};
}
if(!new URLSearchParams(location.search).has('code')&&new URLSearchParams(location.search).get('vista')==='demo')abrirDemo();else login();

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
 const preparar=async(vigente)=>{
  const {QUE_VE_EL_ENTRENADOR:aviso,VERSION_CONSENTIMIENTO_ENTRENADOR:version}=await import(appEntreno+'../nucleo/panel-entrenador.js');
  if(!vigente())return;
  zona.replaceChildren();
  const texto=document.createElement('p');
  texto.textContent='Tu ficha aparecerá en el panel de esta misma cuenta.';
  zona.append(texto);
  for(const linea of ['Datos compartidos: '+aviso.ve.join('; '),'Datos excluidos: '+aviso.no_ve.join('; '),aviso.ademas]){
   const p=document.createElement('p');p.textContent=linea;zona.append(p);
  }
  boton('Activar mi ficha',async activo=>{
   await nube.responderInvitacionEntrenador(acceso.uid,version);
   if(activo())await lista();
  });
  boton('Cancelar',lista);
 };
 const form=document.createElement('form');
 form.className='invitar-alumno';
 form.innerHTML='<label for="correo-alumno">Correo del alumno en Entreno</label><div><input id="correo-alumno" name="correo" type="email" required maxlength="254" autocomplete="off"><button type="submit">Invitar</button></div>';
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(!comprobarCuenta())return;
  const turno=generacion, b=ev.submitter;
  b.disabled=true;
  try{
   await nube.invitarAlumnoEntrenador(form.elements.correo.value.trim());
   if(turno!==generacion || !comprobarCuenta())return;
   form.reset();
   notice.textContent='Si esa cuenta puede vincularse, verá la invitación en Perfil, Entrenador.';
  }catch(e){
   if(turno===generacion)notice.textContent=e.message||'No se pudo preparar la invitación.';
  }finally{b.disabled=false}
 };
 zona.append(form);
 if(!activos.has(acceso.uid))boton('Ser mi propio entrenador',preparar);
}

async function miCuenta(){
 if(!acceso || !comprobarCuenta())return;
 const turno=vista('<button id="alumnos">Alumnos vinculados</button><h1>Mi historial y mi plan</h1><p>'+esc(nube.correo())+'</p><section class="agenda"></section><section id="sesionesPropias">Cargando sesiones…</section><section id="planPropio">Cargando plan…</section>');
 root.querySelector('#alumnos').onclick=lista;
 const vigente=()=>turno===generacion && comprobarCuenta();
 const propia={nombre:'Mi cuenta',d:{}};
 function actualizar(){
  agenda(root.querySelector('.agenda'),[propia],esc,prescripcion,null,hoyChile());
 }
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
     if(x.tipo==='calentamiento')continue;
     const id=x.ejercicio_id||x.ejercicio_nombre;
     if(!grupos.has(id))grupos.set(id,{ejercicio_id:id,ejercicio:x.ejercicio_nombre||String(id||'Ejercicio').replaceAll('_',' '),series:[]});
     grupos.get(id).series.push({kg:x.carga_kg,reps:x.reps,rir:x.rir,seg:x.duracion_seg,m:x.distancia_m});
    }
    return {fecha:s.fecha,titulo:s.titulo,ejercicios:[...grupos.values()]};
   });
   propia.d.sesiones_recientes=resumen;actualizar();
   caja.innerHTML='<h2>Historial sincronizado</h2><p>'+sesiones.length+' sesiones en tu cuenta de Entreno.</p>'+ (sesiones.length?'<div class="evolucion"></div>'+ordenadas.map((s,i)=>'<details><summary>'+esc(s.fecha)+' · '+esc(s.titulo||'Sesión')+'</summary>'+resumen[i].ejercicios.map(e=>'<p><b>'+esc(e.ejercicio)+'</b> · '+e.series.length+' series</p>').join('')+'</details>').join(''):'<p>El servidor devolvió el historial vacío. Los registros guardados solo en el teléfono o en el tablero anterior no se incluyen aquí.</p>');
   if(sesiones.length)progreso(resumen,caja.querySelector('.evolucion'),esc);
  }),
  seccion('#planPropio','Plan activo',()=>nube.cargarPlan(),(caja,plan)=>{
   propia.d.plan=plan;
   propia.d.proximos_dias=(plan?.dias||[]).filter(d=>d.ejercicios?.length).map(d=>({
    fecha:d.fecha,foco:d.foco||d.tipo,ejercicios:d.ejercicios.map(e=>({...e,ejercicio:e.nombre||String(e.ejercicio_id||'Ejercicio').replaceAll('_',' '),kg:e.carga_kg}))
   }));
   actualizar();
   caja.innerHTML='<h2>Mi plan activo</h2>'+(plan?'<p>'+esc(plan.objetivo||'')+' · Inicio '+esc(plan.inicio)+'</p>'+(plan.dias||[]).map(d=>'<details><summary>'+esc(d.fecha)+' · '+esc(d.foco||d.tipo||'Sesión')+'</summary>'+(d.ejercicios||[]).map(e=>'<p>'+esc(String(e.ejercicio_id||'Ejercicio').replaceAll('_',' '))+' · '+esc(prescripcion({...e,kg:e.carga_kg}))+'</p>').join('')+'</details>').join(''):'<p>Esta cuenta no tiene un plan activo en el servidor.</p>');
  })
 ]);
}

