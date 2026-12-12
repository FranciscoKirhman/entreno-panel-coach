import { estudio } from "./estudio.js";
const base = "https://franciscokirhman.github.io/entreno-beta/";
const volver = () => location.replace("./");
async function abrir() {
  const id = location.hash.slice(1);
  if (!/^[a-f0-9-]{36}$/i.test(id)) return volver();
  const nube = await import(base + "app/nube.js");
  if (!await nube.iniciar() || !nube.conectado()) {
    throw Error();
  }
  const uid = nube.usuarioId();
  const activo = () => uid && nube.usuarioId() === uid && nube.conectado();
  const salir = () => {
    document.body.replaceChildren();
    volver();
  };
  addEventListener("storage", () => {
    if (!activo()) salir();
  });
  addEventListener("pageshow", (ev) => {
    if (ev.persisted) location.reload();
  });
  addEventListener("hashchange", () => location.reload());
  setInterval(() => {
    if (!activo()) salir();
  }, 1000);
  const [r, ej, tec, m] = await Promise.all([
    nube.estudioEntrenador ? nube.estudioEntrenador(id) : fichaCompatible(nube,id),
    fetch(base + "contenido/ejercicios.json").then((r) => r.json()),
    fetch(base + "contenido/tecnica.json").then((r) => r.json()),
    import(base + "nucleo/maquinas.js"),
  ]);
  if (!activo()) return salir();
  if (!r.person) throw Error();
  const cat = Object.fromEntries(ej.ejercicios.map((e) => {
    const t = tec.ejercicios[e.id];
    return [e.id, {
      n: e.nombre,
      p: e.patron,
      m: m.dependeDeMaquina(e),
      steps: typeof t === "string" ? [t] : t?.pasos || [],
      img: base + "app/img/ejercicios/mini/" + encodeURIComponent(e.id) +
        ".webp",
    }];
  }));
  document.addEventListener("error", (ev) => {
    if (ev.target instanceof HTMLImageElement) ev.target.hidden = true;
  }, true);
  estudio({
    cat,
    today: r.today,
    people: [{ ...r.person, name: r.nombre || "Alumno" }],
  }, nube.reservaEntrenador ? async (datos) => {
    if (!activo()) return salir();
    const res = await nube.reservaEntrenador(id, datos);
    return res.texto + " · " + res.modelo +
      (res.costo_usd != null ? " · USD " + res.costo_usd : "");
  } : null, volver);
  if(r.parcial)document.querySelector("footer").prepend("Vista parcial del servidor actual. Sin bloque completo, preferencias ni pruebas de RIR. ");
}
abrir().catch(() => {
  document.querySelector("main").innerHTML =
    'No se pudo abrir el estudio. Verifica la cuenta y la versión del servidor. <a href="./">Volver al grupo</a>';
});

// Compatibilidad mientras siga publicada la versión anterior del cliente.
async function fichaCompatible(nube,id){
 const d=await nube.panelEntrenador(id)
 if(d.alumno?.id!==id)throw Error()
 const past=(d.sesiones_recientes||[]).map(s=>({
   f:s.fecha,t:'Sesión registrada',x:s.ejercicios.filter(e=>e.ejercicio_id).flatMap(e=>e.series.map(r=>[e.ejercicio_id,r.kg,r.reps,r.rir,e.pedido?.rir??null,null]))
 }))
 const plan=(d.proximos_dias||[]).filter(d=>!d.realizada&&!past.some(s=>s.f===d.fecha)).map(d=>({
   f:d.fecha,t:d.foco||'Sesión',x:d.ejercicios.filter(e=>e.ejercicio_id).map(e=>[e.ejercicio_id,e.series,e.reps_min,e.reps_max,e.kg,e.rir])
 }))
 return {parcial:true,nombre:d.alumno.nombre,today:new Date().toLocaleDateString('sv-SE',{timeZone:'America/Santiago'}),person:{past,plan,well:[],checks:[],fav:[],avoid:[],parcial:true}}
}
