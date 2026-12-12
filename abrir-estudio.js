import { estudio } from "./estudio.js";
const base = "https://franciscokirhman.github.io/entreno-beta/";
const volver = () => location.replace("./");
async function abrir() {
  const id = location.hash.slice(1);
  if (!/^[a-f0-9-]{36}$/i.test(id)) return volver();
  const nube = await import(base + "app/nube.js");
  if (!await nube.iniciar() || !nube.conectado() || !nube.estudioEntrenador) {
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
    nube.estudioEntrenador(id),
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
    const res = await nube.reservaEntrenador(id, datos);
    return res.texto + " · " + res.modelo +
      (res.costo_usd != null ? " · USD " + res.costo_usd : "");
  }, volver);
}
abrir().catch(() => {
  document.querySelector("main").innerHTML =
    'No se pudo abrir el estudio. Verifica la cuenta y la versión del servidor. <a href="./">Volver al grupo</a>';
});
