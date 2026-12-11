const base = 'https://franciscokirhman.github.io/entreno-beta/contenido/';
async function recurso(nombre) {
  const r = await fetch(base + nombre + '.json', {credentials:'omit'});
  if (!r.ok) throw Error('Catálogo no disponible.');
  return r.json();
}
export async function cargarCatalogo() {
  const [principal, extra, tecnica, ampliada] = await Promise.all(['ejercicios','ejercicios-extra','tecnica','tecnica-extra'].map(recurso));
  const indice = new Map();
  for (const e of principal.ejercicios) {
    let t = tecnica.ejercicios[e.id];
    for (let i=0; typeof t === 'string' && i<5; i++) t=tecnica.ejercicios[t];
    const especifica = Boolean(t && typeof t === 'object');
    indice.set(e.id,{nombre:e.nombre, pasos:(especifica ? t : tecnica.patrones[e.patron])?.pasos || [], especifica});
  }
  for(const e of extra.ejercicios) if(!indice.has(e.id)) indice.set(e.id,{nombre:e.n,pasos:ampliada.tecnica[e.id] || [], especifica:true});
  return indice;
}
export function revisar(e, indice) {
  const ficha=indice?.get(e.ejercicio_id);
  const hallazgos=[];
  if(e.series != null && (!Number.isInteger(e.series) || e.series<1)) hallazgos.push(['Reglas','Cantidad de series inválida.']);
  if(e.reps_min!=null && e.reps_max!=null && e.reps_min>e.reps_max) hallazgos.push(['Reglas','El mínimo de repeticiones supera el máximo.']);
  if(e.rir!=null && (e.rir<0 || e.rir>10)) hallazgos.push(['Reglas','Esfuerzo fuera del rango de 0 a 10 RIR.']);
  if(indice && !ficha) hallazgos.push(['Nombre','Sin coincidencia en el catálogo público. Puede ser un ejercicio propio.']);
  if(ficha && ficha.nombre!==e.ejercicio) hallazgos.push(['Nombre','El nombre difiere del catálogo: '+ficha.nombre]);
  if(ficha && !ficha.pasos.length) hallazgos.push(['Tutorial','Faltan pasos de técnica.']);
  else if(ficha && !ficha.especifica) hallazgos.push(['Tutorial','Usa los pasos generales del patrón. Revisa si corresponden a esta variante.']);
  return {ficha,hallazgos};
}
