const iso = d => d.toISOString().slice(0,10);
const fecha = f => new Date(f+'T12:00:00Z');
export const hoyChile = () => new Date().toLocaleDateString('sv-SE',{timeZone:'America/Santiago'});
export function mover(f,dias){
  const d=fecha(f);
  d.setUTCDate(d.getUTCDate()+dias);
  return iso(d);
}
export function mes(f,delta=0){
  const d=fecha(f.slice(0,7)+'-01');
  d.setUTCMonth(d.getUTCMonth()+delta);
  const inicio=iso(d), margen=(d.getUTCDay()+6)%7;
  d.setUTCMonth(d.getUTCMonth()+1,0);
  return {inicio,margen,dias:Array.from({length:d.getUTCDate()},(_,i)=>mover(inicio,i))};
}
export function agrupar(fichas){
  const fechas=new Map();
  for(const alumno of fichas){
    for(const [campo,tipo] of [['sesiones_recientes','Registro'],['proximos_dias','Plan'],['instrucciones','Indicación']]){
      for(const item of alumno.d[campo]||[]){
        if(!item.fecha || (tipo==='Indicación' && item.alcance!=='fecha'))continue;
        if(!fechas.has(item.fecha))fechas.set(item.fecha,[]);
        fechas.get(item.fecha).push({alumno,tipo,item});
      }
    }
  }
  return fechas;
}
export function agenda(caja,fichas,esc,prescripcion,accion,inicial,grupo=false){
  const hoy=hoyChile(), datos=agrupar(fichas);
  const fechas=[...datos.keys()].sort();
  const proxima=fechas.find(f=>f>=hoy && datos.get(f).some(e=>e.tipo==='Plan'));
  const ultima=fechas.filter(f=>datos.get(f).some(e=>e.tipo==='Registro')).at(-1);
  const formato=(f,op)=>fecha(f).toLocaleDateString('es-CL',{timeZone:'UTC',...op});
  function pintar(f){
    const {margen,dias}=mes(f);
    const eventos=datos.get(f)||[];
    const celdas=dias.map(d=>{
      const filas=datos.get(d)||[];
      const tipos=[...new Set(filas.map(x=>x.tipo))];
      return '<button data-dia="'+d+'" aria-pressed="'+(f===d)+'" '+(d===hoy?'aria-current="date"':'')+' aria-label="'+d+' '+(tipos.join(', ')||'sin datos')+'">'+Number(d.slice(-2))+'<span>'+tipos.map(t=>'<i class="'+t+'"></i>').join('')+'</span></button>';
    });
    const acciones=[];
    function boton(texto,a,e){
      return '<button class="primary" data-elegir="'+(acciones.push(()=>accion(a,f,e))-1)+'">'+esc(texto)+'</button>';
    }
    const detalle=fichas.map(a=>{
      const filas=eventos.filter(x=>x.alumno===a);
      const bloques=filas.map(({tipo,item:s})=>{
        const ejercicios=(s.ejercicios||[]).map(e=>{
          const series=(Array.isArray(e.series)?e.series:[]).map(v=>['kg','reps','rir','seg','m'].filter(k=>v[k]!=null).map(k=>k==='rir'?'RIR '+v[k]:v[k]+' '+k).join(' · ')).join(' / ');
          return '<p><b>'+esc(e.ejercicio)+'</b><br>'+esc(tipo==='Plan'?prescripcion(e):series||'Sin series de trabajo')+
            (e.pedido?'<br>Meta · '+esc(prescripcion(e.pedido)):'')+
            (tipo==='Plan'&&accion&&!grupo&&f>=hoy?'<br>'+boton('Ajustar',a,e):'')+'</p>';
        }).join('');
        return '<section><strong><i class="'+tipo+'"></i> '+tipo+'</strong> · '+esc(s.titulo||s.foco||s.texto||'Sesión')+ejercicios+
          (s.saltados?.length?'<small>Sin registrar · '+esc(s.saltados.join(', '))+'</small>':'')+'</section>';
      }).join('');
      return '<article><h3>'+esc(a.nombre)+'</h3>'+(bloques||'<p>Sin datos para esta fecha</p>')+
        (grupo?boton('Abrir ficha en este día',a):accion&&f>=hoy?boton('Proponer sesión para este día',a):'')+'</article>';
    }).join('');
    caja.innerHTML='<div class="mes"><div class="nav"><button aria-label="Mes anterior" data-salto="'+mes(f,-1).inicio+'">‹</button><b>'+formato(f,{month:'long',year:'numeric'})+'</b><button aria-label="Mes siguiente" data-salto="'+mes(f,1).inicio+'">›</button></div>'+
      '<div class="dias">'+['L','M','X','J','V','S','D'].map(x=>'<b>'+x+'</b>').join('')+'<span></span>'.repeat(margen)+celdas.join('')+'</div>'+
      '<div class="clave"><span><i class="Registro"></i> Registro</span><span><i class="Plan"></i> Plan</span><span><i class="Indicación"></i> Indicación</span></div>'+
      '<div class="atajos"><button data-salto="'+hoy+'">Hoy</button>'+(ultima?'<button data-salto="'+ultima+'">Última sesión</button>':'')+(proxima?'<button data-salto="'+proxima+'">Próximo plan</button>':'')+'</div>'+
      '<small>'+(accion?'Por ficha se muestran hasta 8 sesiones recientes y 7 días de plan. ':'Solo datos sincronizados de tu cuenta. ')+'Un día vacío no indica inasistencia.</small></div>'+
      '<div class="detalle" aria-live="polite"><h2>'+formato(f,{weekday:'long',day:'numeric',month:'long'})+'</h2>'+detalle+'</div>';
    caja.querySelectorAll('[data-dia],[data-salto]').forEach(b=>b.onclick=()=>{
      const siguiente=b.dataset.dia||b.dataset.salto;
      pintar(siguiente);
      caja.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    });
    caja.querySelectorAll('[data-elegir]').forEach(b=>b.onclick=acciones[b.dataset.elegir]);
  }
  pintar(inicial||proxima||ultima||hoy);
}
