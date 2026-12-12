import test from 'node:test';
import assert from 'node:assert/strict';
import {mes,agrupar,mover,agenda} from './agenda.js';
test('meses desde lunes y cambio de año sin desfase',()=>{
  assert.equal(mes('2026-12-31',1).inicio,'2027-01-01');
  assert.equal(mes('2026-01-01',-1).inicio,'2025-12-01');
  assert.equal(mes('2024-02-21').dias.length,29);
  assert.equal(mes('2026-12-01').margen,1);
  assert.equal(mover('2026-09-05',1),'2026-09-06');
});
test('conserva dos sesiones, plan e indicación de un día y separa alumnos',()=>{
  const fecha='2026-12-12', s={fecha};
  const a={d:{sesiones_recientes:[s,s],proximos_dias:[s],instrucciones:[{fecha,alcance:'fecha'},{alcance:'siempre'}]}};
  const b={d:{sesiones_recientes:[s]}};
  const datos=agrupar([a,b,{d:{}}]);
  assert.equal(datos.size,1);
  assert.deepEqual(datos.get(fecha).filter(e=>e.alumno===a).map(e=>e.tipo),['Registro','Registro','Plan','Indicación']);
  assert.equal(datos.get(fecha).at(-1).alumno,b);
});
test('la vista de grupo abre la ficha correcta en la fecha seleccionada',()=>{
  const botones=[{dataset:{elegir:0}},{dataset:{elegir:1}}];
  const caja={querySelectorAll:q=>q==='[data-elegir]'?botones:[]};
  const fichas=['A','B'].map(nombre=>({nombre,d:{}}));
  let destino;
  agenda(caja,fichas,String,String,(a,f)=>destino=[a.nombre,f],'2026-12-09',true);
  botones[1].onclick();
  assert.deepEqual(destino,['B','2026-12-09']);
  assert.match(caja.innerHTML,/Sin datos/);
});

import {semanasDelBloque} from './agenda.js';
test('el bloque cruza de año, identifica descarga y omite calentamientos',()=>{
 const d={plan:{inicio:'2026-12-28',semanas:2,semana_descarga:2},sesiones_recientes:[{fecha:'2027-01-03',ejercicios:[{series:[{tipo:'calentamiento'},{}]}]}],proximos_dias:[{fecha:'2027-01-05'}]};
 const [a,b]=semanasDelBloque(d,'2027-01-04');
 assert.equal(a.series,1);assert.ok(!a.actual&&b.actual&&b.descarga);assert.equal(b.fecha,'2027-01-05');
});

import {alumnosDemo,muestra,portada} from './demo.js';
import {progreso} from './graficos.js';
test('el grupo de demostración abre con datos y la próxima sesión',()=>{
 const hoy='2026-12-12';
 const fichas=alumnosDemo.map((a,i)=>({i,nombre:a.apodo,d:muestra(a.alumno_id,hoy)}));
 const resumen=portada(fichas,hoy,String);
 assert.match(resumen,/8 de 10/);
 assert.match(resumen,/80%/);
 assert.match(resumen,/Hoy · Espalda/);
 assert.match(resumen,/Mañana · Piernas/);
 assert.equal(semanasDelBloque(fichas[0].d,hoy)[1].actual,true);
});
test('los calentamientos no cambian la comparación de cargas',()=>{
 const caja={value:0,querySelector:()=>caja};
 const d=muestra('uno','2026-12-12');
 d.sesiones_recientes.unshift({fecha:'2026-12-12',ejercicios:[{ejercicio_id:'sentadilla_barra',series:[{tipo:'calentamiento',kg:10}]}]});
 progreso(d.sesiones_recientes,caja,String);
 assert.match(caja.innerHTML,/\+6 kg/);
});
test('una fecha inválida no entra al calendario',()=>{
 assert.equal(agrupar([{d:{sesiones_recientes:[{fecha:'sin fecha'}]}}]).size,0);
});
