import { estudio } from "./estudio.js";
const base = "https://franciscokirhman.github.io/entreno-beta/";
const volver = () => location.replace("./");
async function abrir() {
  const id = location.hash.slice(1);
  if (!/^[a-f0-9-]{36}$/i.test(id)) return volver();
  // Comparte la sesión de Entreno sin depender de una actualización del alumno.
  const [{createClient}, {CONFIG}, perfiles] = await Promise.all([
    import(base + 'app/vendor/supabase-2.118.0.js'),
    import(base + 'app/config.js'),
    import(base + 'nucleo/perfiles-prueba.js')
  ]);
  const clave = () => perfiles.claveSesionPerfilPrueba(
    CONFIG.modoPrueba ? perfiles.perfilPruebaActivo(localStorage)?.id || null : null
  );
  const storageKey = clave();
  const cliente = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
    auth: {storageKey, persistSession:true, flowType:'pkce', detectSessionInUrl:false}
  });
  const {data:{session},error} = await cliente.auth.getSession();
  if(error || !session)return volver();
  const uid = session.user.id;
  let vigente = true;
  const activo = () => vigente && storageKey === clave();
  const salir = () => {
    document.body.replaceChildren();
    volver();
  };
  cliente.auth.onAuthStateChange((_, sesion) => {
    if(sesion?.user.id !== uid) { vigente=false; salir(); }
  });
  async function solicitar(datos) {
    if(!activo()) throw Error();
    const ruta = datos ? "entrenador" : "entrenador?estudio=1&alumno="+encodeURIComponent(id);
    const opciones = datos ? {method:"POST", body:{accion:"reserva",alumno:id,datos}} : {method:"GET"};
    const {data,error}=await cliente.functions.invoke(ruta,opciones);
    if(error||!activo()||!data)throw Error();
    return data;
  }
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
    solicitar(),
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
  }, async (datos) => {
    if (!activo()) return salir();
    const res = await solicitar(datos);
    return res.texto + " · " + res.modelo +
      (res.costo_usd != null ? " · USD " + res.costo_usd : "");
  }, volver);
}
abrir().catch(() => {
  document.querySelector("main").innerHTML =
    'No se pudo abrir el estudio. Verifica la cuenta y la versión del servidor. <a href="./">Volver al grupo</a>';
});
