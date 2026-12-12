import {mover} from './agenda.js';

// Ejemplos deterministas. Nunca se consultan cuentas ni se guardan sesiones.
export const alumnosDemo = [
  {alumno_id:'uno', apodo:'Alumna A'},
  {alumno_id:'dos', apodo:'Alumno B'}
];

export function muestra(id,hoy) {
  const a=id==='uno';
  const ejercicio=a
    ? {ejercicio_id:'sentadilla_barra',ejercicio:'Sentadilla con barra'}
    : {ejercicio_id:'remo_polea_v',ejercicio:'Remo en polea con agarre en V'};
  const meta={series:3,reps_min:8,reps_max:10,rir:2};
  const entrenamiento=a?'Piernas':'Espalda';
  const cargas=a?[40,42,42,44,46]:[30,30,32];
  const dias=a?[13,10,7,4,1]:[12,8,3];
  const fechas=a?[1,4,7,10,13]:[0,3,6,9,12];
  return {
    ficticio:true,alumno:{id,nombre:alumnosDemo.find(x=>x.alumno_id===id).apodo},
    plan:{inicio:mover(hoy,-13),semanas:4,semana_descarga:4,objetivo:'Fuerza'},
    sesiones_recientes:dias.map((d,i)=>({
      fecha:mover(hoy,-d),titulo:entrenamiento,
      ejercicios:[{...ejercicio,pedido:meta,series:Array.from({length:3},()=>({kg:cargas[i],reps:8,rir:2}))}]
    })).reverse(),
    proximos_dias:fechas.map(d=>({fecha:mover(hoy,d),foco:entrenamiento,
      ejercicios:[{...ejercicio,...meta,series:d>=8?2:3}]})),
    instrucciones:[],alertas:[],asistencia_14_dias:{hechas:dias.length,planificadas:5}
  };
}

export function portada(fichas,hoy,esc) {
  const total=campo=>fichas.reduce((n,a)=>n+a.d.asistencia_14_dias[campo],0);
  const hechas=total('hechas'), previstas=total('planificadas');
  const cifra=(n,t)=>'<div class="metric"><b>'+n+'</b>'+t+'</div>';
  const filas=fichas.map(({nombre,d,i})=>{
    const a=d.asistencia_14_dias;
    const siguiente=d.proximos_dias[0];
    const pesos=d.sesiones_recientes.map(s=>s.ejercicios[0].series[0].kg).reverse();
    const fecha=siguiente.fecha===hoy?'Hoy':siguiente.fecha===mover(hoy,1)?'Mañana':siguiente.fecha;
    return '<article class="card"><h3>'+esc(nombre)+'</h3><p>'+esc(fecha)+' · '+esc(siguiente.foco)+'</p>'+
      '<label>Asistencia · '+a.hechas+' de '+a.planificadas+'<progress value="'+a.hechas+'" max="'+a.planificadas+'"></progress></label>'+
      '<small>'+esc(d.sesiones_recientes[0].ejercicios[0].ejercicio)+'</small>'+
      '<p><b>'+pesos[0]+' → '+pesos.at(-1)+' kg</b> · 3 × 8</p>'+
      '<button data-i="'+i+'">Ver ficha y progreso</button></article>';
  }).join('');
  return '<h1>Mi grupo</h1><p>Últimos 14 días · Datos ficticios</p><div class="metrics">'+
    cifra(fichas.length,'Alumnos')+cifra(hechas+' de '+previstas,'Sesiones')+cifra(Math.round(100*hechas/previstas)+'%','Asistencia')+
    '</div><div class="alumnos">'+filas+'</div><h2>Calendario del grupo</h2><div class="agenda"></div>';
}
