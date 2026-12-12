const dias = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
export function actividad(sesiones) {
  const totales = dias.map(() => 0);
  for (const sesion of sesiones) {
    const dia = new Date(sesion.fecha + 'T12:00:00Z').getUTCDay();
    if (Number.isInteger(dia)) totales[(dia+6)%7]++;
  }
  return totales;
}
function barras(titulo, etiquetas, valores, esc) {
  const max = Math.max(1,...valores.filter(Number.isFinite));
  return '<section class="card"><h3>'+esc(titulo)+'</h3>'+etiquetas.map((label,i)=>{
    const valor=valores[i];
    return '<div class="barra"><span>'+esc(label)+'</span><meter min="0" max="'+max+'" value="'+(valor??0)+'"></meter><b>'+esc(valor??'s/d')+'</b></div>';
  }).join('')+'</section>';
}
export function graficoActividad(valores, esc) {
  return barras('Sesiones registradas por día de la semana', dias, valores, esc);
}
export function progreso(sesiones, destino, esc) {
  const ejercicios=new Map();
  for(const sesion of [...sesiones].sort((a,b)=>a.fecha.localeCompare(b.fecha))) {
    for(const e of sesion.ejercicios||[]) {
      const id=e.ejercicio_id || e.ejercicio;
      
      const series=(e.series||[]).filter(s=>s.tipo!=='calentamiento'), pesos=series.map(s=>s.kg).filter(Number.isFinite);
      if(!series.length) continue;
      if(!ejercicios.has(id)) ejercicios.set(id,{nombre:e.ejercicio, filas:[]});
      ejercicios.get(id).filas.push({fecha:sesion.fecha,kg:pesos.length?Math.max(...pesos):null,series:series.length,
        reps:series.length && series.every(s=>Number.isFinite(s.reps))?series.reduce((a,s)=>a+s.reps,0):null,
        meta:e.pedido?.series, min:e.pedido?.reps_min, max:e.pedido?.reps_max});
    }
  }
  const opciones=[...ejercicios.values()];
  if(!opciones.length){destino.textContent='Sin ejercicios registrados para comparar.';return}
  destino.innerHTML='<h2>Evolución por ejercicio</h2><label>Ejercicio<select>'+opciones.map((e,i)=>'<option value="'+i+'">'+esc(e.nombre)+'</option>').join('')+'</select></label><div class="resultado"></div>';
  const selector=destino.querySelector('select');
  function pintar(){
    const todas=opciones[Number(selector.value)].filas;
    const filas=todas.slice(-8), fechas=filas.map(f=>f.fecha.slice(5).split('-').reverse().join('/') );
    const conCarga=filas.filter(f=>f.kg!=null);
    const delta=conCarga.length>1?Math.round((conCarga.at(-1).kg-conCarga[0].kg)*100)/100:null;
    const cambio=!conCarga.length?'':delta==null?'Se necesitan dos registros de carga para comparar.':'Cambio en carga máxima entre '+esc(conCarga[0].fecha)+' y '+esc(conCarga.at(-1).fecha)+' · '+(delta>0?'+':'')+delta+' kg. Compara también repeticiones y esfuerzo.';
    const grafico=(nombre,clave)=>barras(nombre,fechas,filas.map(f=>f[clave]),esc);
    destino.querySelector('.resultado').innerHTML=
      (todas.length>8?'<small>Últimas 8 de '+todas.length+' sesiones</small>':'')+
      (conCarga.length?'<p>'+cambio+'</p>'+grafico('Carga máxima (kg)','kg'):'')+
      (filas.some(f=>f.reps!=null)?grafico('Repeticiones totales','reps'):'')+
      grafico('Series de trabajo','series')+
      '<details><summary>Metas por sesión</summary>'+filas.map(f=>'<p>'+esc(f.fecha)+' · '+
        (f.meta==null?'Sin meta':esc(f.meta)+' series'+(f.min==null?'':' · '+esc(f.min)+' a '+esc(f.max??f.min)+' repeticiones'))+'</p>').join('')+'</details>';
  }
  selector.onchange=pintar;pintar();
}
