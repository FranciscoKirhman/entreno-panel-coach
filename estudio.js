export function estudio({ today, people, cat }, ask, exit) {
  // Histórico: [ejercicio, kg, reps, RIR informado, RIR previsto, máquina].
  // Plan: [ejercicio, series, mínimo, máximo, kg, RIR previsto].
  for (const person of people) {
    const days = new Map();
    for (const d of person.past) {
      if (days.has(d.f)) days.get(d.f).x.push(...d.x);
      else days.set(d.f, d);
    }
    person.past = Array.from(days.values()).sort((a, b) =>
      a.f.localeCompare(b.f)
    );
  }
  const $ = (s) => document.querySelector(s),
    esc = (s) =>
      String(s ?? "").replace(
        /[&<>"']/g,
        (c) => ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[c]),
      );
  const date = (f) => new Date(f + "T12:00:00Z"),
    inc = (f, n) =>
      new Date(+date(f) + 86400000 * n).toISOString().slice(0, 10),
    fmt = (f) =>
      date(f).toLocaleDateString("es-CL", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
    month = (f) =>
      date(f).toLocaleDateString("es-CL", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    monday = (f) => inc(f, -((date(f).getUTCDay() + 6) % 7));
  const btn = (id, t, c = "") =>
      '<button type="button" data-go="' + esc(id) + '" class="' + c + '">' + t +
      "</button>",
    num = (x) => x == null ? "·" : Number(x.toFixed(1)).toLocaleString("es-CL"),
    uniq = (x) => [...new Set(x)],
    avg = (x) => x.length ? x.reduce((s, v) => s + v, 0) / x.length : null,
    valid = (v) => v != null && Number.isFinite(+v),
    sum = (x) => x.reduce((s, v) => s + v, 0);
  const name = (e) => esc(cat[e]?.n || e.replaceAll("_", " ")),
    pic = (e) =>
      cat[e]?.img
        ? '<img class="thumb" alt="" src="' + esc(cat[e].img) + '">'
        : "",
    opt = (v, t, on) =>
      '<option value="' + esc(v) + '" ' + (on ? "selected" : "") + ">" +
      esc(t) + "</option>";
  let idx = people.length - 1,
    p,
    tab = 0,
    sel,
    view,
    source = "",
    cycle = "",
    undo = [],
    filter = "",
    flash = "",
    compare = [],
    D = $("dialog");
  const past = (f) => p.past.find((d) => d.f === f),
    future = (f) => p.plan.find((d) => d.f === f),
    first = () => p.plan.slice().sort((a, b) => a.f.localeCompare(b.f))[0],
    isMachine = (e) => !p.parcial && cat[e]?.m,
    gear = (x) => x[5] || 1;
  const entries = (e) =>
    p.past.flatMap((d) =>
      d.x.filter((x) => x[0] === e).map((x) => ({ f: d.f, x }))
    );
  const tests = () =>
    p.checks.filter((r) => r.f >= inc(today, -84) && r.f <= today).slice(-3);
  function bias() {
    const a = tests().map((r) => r.c.reales - r.c.predichas).sort((a, b) =>
      a - b
    );
    return a.length
      ? avg([a[Math.floor((a.length - 1) / 2)], a[Math.floor(a.length / 2)]])
      : null;
  }
  function choose(i) {
    p = people[idx = i];
    sel = first()?.f || today;
    view = sel.slice(0, 7) + "-01";
    source =
      cycle =
      filter =
      flash =
        "";
    undo = [];
    compare = [];
    render();
  }
  function modal(title, html) {
    $("#content").innerHTML = "<h2>" + title + "</h2>" + html;
    if (!D.open) D.showModal();
    D.scrollTop = 0;
  }
  function change(label, fn) {
    undo.push({ data: JSON.stringify(p), sel, label });
    fn();
    flash = label;
    source = "";
    D.close();
    render();
  }
  function render() {
    $("header").innerHTML = "<strong>▥　Entreno</strong>" +
      ["Planificación", "Mesociclos", "Ejercicios", "Guía"].map((t, i) =>
        btn("tab:" + i, t, i === tab ? "on" : "")
      ).join("") + '<select aria-label="Alumno" id="person">' +
      people.map((r, i) => opt(i, r.name, i === idx)).join("") + "</select>" +
      (exit ? btn("exit", "Volver") : "");
    $("#person").onchange = (e) => {
      if (
        !undo.length ||
        confirm("Al cambiar de alumno se descartan los borradores. ¿Continuar?")
      ) {
        while (undo.length) people[idx] = JSON.parse(undo.pop().data);
        choose(+e.target.value);
      } else e.target.value = idx;
    };
    $("#notice").innerHTML = source
      ? "Elige el destino de " + esc(future(source).t) +
        btn("cancel", "Cancelar")
      : flash
      ? esc(flash) + btn("dismiss", "Listo")
      : "";
    $("main").innerHTML = (p.parcial ? '<p class="hint">Vista parcial · El servidor aún no informa máquinas, favoritos ni mesociclos completos. Confirma el equipo antes de comparar.</p>' : '') + '<div class="row"><h1>' + esc(p.name) + " · " +
      ["Calendario", "Mesociclos", "Ejercicios", "Guía del entrenador"][tab] +
      '</h1><div class="tools">' +
      btn("log", "Borradores (" + undo.length + ")") +
      btn("ai", ask ? "Consultar IA" : "Preparar consulta IA", "primary") +
      "</div></div>" + [calendar, cycles, exercises, guide][tab]();
    $("footer").textContent = "Copia de trabajo · " + fmt(today) +
      " · Los cambios se pierden al salir o recargar. No se sincronizan con el alumno.";
    if ($("#cycle")) {
      $("#cycle").onchange = (e) => {
        cycle = e.target.value;
        render();
      };
    }
    if ($("#search")) {
      $("#search").oninput = (e) => {
        filter = e.target.value;
        $("#list").innerHTML = list();
      };
    }
  }
  function calendar() {
    let f = view,
      days = "",
      active = future(sel) || first(),
      end = inc(f, 32).slice(0, 7) + "-01";
    for (let day = monday(f); day < end; day = inc(day, 1)) {
      if (day < f) {
        days += "<span></span>";
        continue;
      }
      let d = past(day), q = future(day);
      days += '<button class="day ' + (day === sel ? "chosen " : "") +
        (day === today ? "today " : "") + (d ? "done" : q ? "planned" : "") +
        '" data-go="day:' + day + '" draggable="' + !!(q && !d) +
        '" aria-label="' + fmt(day) + " " +
        esc(d ? "Realizado" : q?.t || "Libre") + '"><b>' +
        Number(day.slice(-2)) + "</b>" +
        (d ? d.x.length + " series" : esc(q?.t)) + "</button>";
    }
    let block = active?.i && active.l
      ? '<div class="row"><b>Mesociclo · ' + fmt(active.i) + " al " +
        fmt(inc(active.i, 7 * active.l - 1)) + "</b>" +
        btn("tab:1", "Analizar RIR ›") + '</div><div class="week">' +
        Array.from({ length: active.l }, (_, j) => {
          let ds = p.plan.filter((z) => z.w === j + 1 && z.i === active.i).sort(
              (u, v) => u.f.localeCompare(v.f),
            ),
            xs = ds.flatMap((z) => z.x);
          return btn(
            ds.length ? "week:" + ds[0].f : "tab:1",
            "<b>" + (active.b === j + 1 ? "Descarga" : "Semana " + (j + 1)) +
              "</b><small>" + (xs.length
                ? sum(xs.map((x) =>
                  x[1]
                )) + " series · RIR " +
                  num(weighted(xs))
                : "Ver registro") +
              "</small>",
            active.w === j + 1 ? "selected" : "",
          );
        }).join("") + "</div>"
      : "";
    return '<div class="layout"><div><article><div class="row">' +
      btn("month:-1", "‹ Anterior") + "<h2>" + month(view) + "</h2>" +
      btn("month:1", "Siguiente ›") + '</div><div class="grid">' +
      ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((t) =>
        "<small>" + t + "</small>"
      ).join("") + days +
      '</div><p><span class="tag done">Realizado</span> <span class="tag planned">Planificado</span>　<small style="display:inline">● Hoy · Arrastra una sesión o toca un día.</small></p>' +
      block + "</article>" + signal() + '</div><article id="detail">' +
      detail() + "</article></div>";
  }
  function weighted(xs) {
    let a = xs.filter((x) => valid(x[5]) && x[1] > 0);
    return a.length
      ? sum(a.map((x) => x[1] * x[5])) / sum(a.map((x) => x[1]))
      : null;
  }
  function detail() {
    let d = past(sel),
      q = future(sel),
      z = d || q,
      head = '<div class="row"><b>' + fmt(sel) + "</b>" + btn("today", "Hoy") +
        "</div>";
    if (!z) {
      return head + "<h2>" + (sel < today ? "Sin registro" : "Día libre") +
        "</h2>" + (sel >= today
          ? btn("bring", "Traer una sesión aquí", "primary") + " " +
            btn("new", "Crear sesión")
          : "No hay una sesión guardada para esta fecha.");
    }
    let xs = uniq(z.x.map((x) => x[0]));
    return head + "<h2>" + esc(z.t) + "</h2><p>" + xs.length +
      " ejercicios · " + (d ? d.x.length : sum(q.x.map((x) => x[1]))) +
      " series" + (z.w ? " · Semana " + z.w + " de " + z.l : "") + "</p>" +
      (d ? "" : "<p>" + btn("move", "Mover o intercambiar", "violet") + " " +
        btn("add", "Agregar ejercicio") + "</p>") +
      xs.map((e) => {
        let a = z.x.filter((x) => x[0] === e), x = a[0], i = z.x.indexOf(x);
        let t = d
          ? a.map((y) =>
            (y[1] ?? "·") + " kg × " + (y[2] ?? "·") + " · RIR " + (y[3] ?? "·")
          ).join("<br>")
          : x[1] + " × " + x[2] + " a " + x[3] + " · " + (x[4] == null
            ? "Sin carga"
            : x[4] + " kg" + (e.includes("asistid") ? " asistidos" : "")) +
            " · RIR " + (x[5] ?? "·");
        return '<div class="line">' +
          btn(
            "ex:" + e,
            pic(e) + "<span>" + name(e) + (p.fav.includes(e) ? " ★" : "") +
              "<small>" + t + "</small></span>",
            "info",
          ) + btn((d ? "fix:" : "edit:") + i, d ? "Corregir" : "Editar") +
          "</div>";
      }).join("") +
      "<small>Toca el nombre para revisar técnica y progreso. ★ Favorito declarado.</small>";
  }
  function relocate(a, b) {
    let u = future(a), v = future(b);
    if (!u || a === b || b < today || past(b) || past(a)) {
      return modal(
        "Destino no disponible",
        "Elige otro día desde hoy sin una sesión realizada.",
      );
    }
    const inside = (z, f) =>
      !z.i || !z.l || (f >= z.i && f < inc(z.i, 7 * z.l));
    if (!inside(u, b) || v && !inside(v, a)) {
      return modal(
        "Fuera del mesociclo",
        "Escoge otra fecha dentro del bloque para conservar su programación.",
      );
    }
    const week = (z, f) =>
      z.i ? 1 + Math.floor((date(f) - date(z.i)) / 604800000) : z.w;
    modal(
      v ? "Intercambiar sesiones" : "Mover sesión",
      '<div class="hint">' + esc(u.t) + " · " + fmt(a) + " → " + fmt(b) +
        (v ? "<br>" + esc(v.t) + " · " + fmt(b) + " → " + fmt(a) : "") +
        "</div>" +
        (week(u, b) !== u.w
          ? "<p>Cambia la semana. Revisa la descarga y el RIR. Se conservan las series y las cargas.</p>"
          : "") +
        "<p>Solo se modifica el borrador.</p>" +
        btn("applyMove", "Confirmar", "primary") + " " +
        btn("cancel", "Cancelar"),
    );
    $("[data-go=applyMove]").onclick = () =>
      change(
        u.t + " · " + fmt(a) + " → " + fmt(b) +
          (v ? " · intercambio con " + v.t : ""),
        () => {
          u.f = b;
          u.w = week(u, b);
          if (v) {
            v.f = a;
            v.w = week(v, a);
          }
          sel = b;
          view = b.slice(0, 7) + "-01";
        },
      );
  }
  function edit(i, done) {
    let z = done ? past(sel) : future(sel),
      e = z.x[i][0],
      a = done ? z.x.filter((x) => x[0] === e) : [z.x[i]],
      fields = done
        ? ["Kg", "Reps", "RIR"]
        : ["Series", "Reps mín.", "Reps máx.", "Kg", "RIR"];
    modal(
      name(e),
      "<form>" +
        a.map((x, j) =>
          "<b>" + (done ? "Serie " + (j + 1) : fmt(sel)) +
          '</b><div class="week">' + fields.map((t, k) =>
            "<label>" + t + '<input name="n' + j + "_" + k +
            '" type="number" min="' + (t === "Kg" || t === "RIR" ? 0 : 1) +
            '" max="' + (t === "RIR" ? 10 : t === "Series" ? 50 : 2000) +
            '" step="' + (t === "Kg" || t === "RIR" ? "any" : 1) + '" value="' +
            (x[k + 1] ?? "") + '" ' +
            (t === "Kg" || t === "RIR" || done && x[k + 1] == null
              ? ""
              : "required") +
            "></label>"
          ).join("") + "</div>"
        ).join("") +
        '<p id="warn"></p><button class="primary">Revisar cambios</button> ' +
        (done ? "" : btn("replace:" + i, "Reemplazar") + " " +
          btn("remove:" + i, "Quitar", "danger")) +
        "</form>",
    );
    $("form").onsubmit = (ev) => {
      ev.preventDefault();
      let diff = [], changes = [];
      for (let [j, x] of a.entries()) {
        let vals = fields.map((t, k) => {
          let value = ev.target.elements["n" + j + "_" + k].value;
          return value === "" ? null : +value;
        });
        if (!done && vals[1] > vals[2]) {
          return $("#warn").textContent = "El mínimo supera al máximo.";
        }
        vals.forEach((v, k) => {
          if (x[k + 1] !== v) {
            changes.push(() => x[k + 1] = v);
            diff.push(
              (done ? "Serie " + (j + 1) + " · " : "") + fields[k] + "　" +
                (x[k + 1] ?? "·") + " → " + (v ?? "·"),
            );
          }
        });
      }
      if (!diff.length) {
        return $("#warn").textContent = "Modifica un valor para continuar.";
      }
      modal(
        name(e),
        diff.join("<br>") + "<p>" +
          btn("applyEdit", "Confirmar borrador", "primary") + "</p>",
      );
      $("[data-go=applyEdit]").onclick = () =>
        change(
          namePlain(e) + " · " + diff.join(", "),
          () => changes.forEach((fn) => fn()),
        );
    };
  }
  const namePlain = (e) => cat[e]?.n || e;
  function picker(i) {
    let q = future(sel),
      old = q.x[i]?.[0],
      ids = Object.keys(cat).filter((e) =>
        !q.x.some((x) => x[0] === e) && !p.avoid.includes(e)
      ).sort((a, b) =>
        Number(cat[b].p === cat[old]?.p) - Number(cat[a].p === cat[old]?.p) ||
        Number(p.fav.includes(b)) - Number(p.fav.includes(a))
      );
    modal(
      old ? "Reemplazar " + name(old) : "Agregar ejercicio",
      '<p>Al agregar se propone un borrador de 2 series, 8 a 12 repeticiones y RIR 2. Al reemplazar se conserva el rango. Primero aparecen los del mismo patrón y los favoritos. Define una carga propia para cada ejercicio.</p><select id="pick">' +
        ids.map((e) =>
          opt(e, (p.fav.includes(e) ? "★ " : "") + namePlain(e), false)
        ).join("") + '</select><p id="preview"></p>' +
        btn("applyPick", "Usar en esta sesión", "primary"),
    );
    let field = $("#pick");
    field.onchange = () =>
      $("#preview").innerHTML = pic(field.value) + " " + name(field.value);
    field.onchange();
    $("[data-go=applyPick]").onclick = () => {
      let e = field.value;
      if (!e) return;
      change("Ejercicio actualizado · " + namePlain(e), () => {
        if (old) q.x[i] = [e, ...q.x[i].slice(1, 4), null, q.x[i][5]];
        else q.x.push([e, 2, 8, 12, null, 2]);
      });
      edit(old ? i : q.x.length - 1, false);
    };
  }
  function pairs() {
    return p.past.flatMap((d) =>
      d.x.filter((x) => valid(x[3]) && valid(x[4])).map((x) => ({
        f: d.f,
        e: x[0],
        r: x[3],
        t: x[4],
        i: d.i,
        w: d.w,
      }))
    );
  }
  function checks() {
    let c = tests(), b = bias();
    return "<article><h2>¿Cuánto acierta al estimar?</h2>" +
      (c.length
        ? '<div class="stats"><div><b>' + c.filter((r) =>
          r.c.reales === r.c.predichas
        ).length + " de " + c.length + "</b>Exactas</div><div><b>" +
          num(avg(c.map((r) => Math.abs(r.c.reales - r.c.predichas)))) +
          "</b>Error absoluto medio</div><div><b>" + (b > 0 ? "+" : "") +
          num(b) +
          "</b>Sesgo mediano</div></div><p>Repeticiones previstas → realizadas en las últimas tres pruebas de 12 semanas.</p>" +
          c.map((r) =>
            '<div class="line">' + fmt(r.f) + "<span>" + name(r.e) +
            "</span><b>" + r.c.predichas + " → " + r.c.reales + "</b></div>"
          ).join("") +
          "<small>Un valor positivo indica que salieron más repeticiones de las previstas. Esta muestra no valida cada serie ni justifica corregirlas en bloque.</small>"
        : "Sin comprobaciones disponibles.") +
      "</article>";
  }
  function cycles() {
    let all = [...p.past, ...p.plan].filter((d) => d.i && d.w),
      ids = uniq(all.map((d) => d.i)).sort().reverse();
    if (!ids.length) {
      return "<article>Sin fechas de bloque disponibles.</article>" + checks();
    }
    let id = cycle || ids[0],
      base = all.filter((d) => d.i === id).sort((a, b) => b.l - a.l)[0],
      rows = pairs().filter((r) => r.i === id);
    let weeks = Array.from({ length: base.l }, (_, n) => {
      let w = n + 1,
        a = rows.filter((r) => r.w === w),
        xs = p.plan.filter((d) => d.i === id && d.w === w).flatMap((d) => d.x);
      return {
        w,
        n: a.length,
        r: avg(a.map((x) => x.r)),
        t: a.length ? avg(a.map((x) => x.t)) : weighted(xs),
        s: sum(xs.map((x) => x[1])),
      };
    });
    let max = Math.max(4, ...weeks.flatMap((r) => [r.r, r.t]));
    return '<div class="layout"><article><select id="cycle" aria-label="Mesociclo">' +
      ids.map((i) =>
        opt(
          i,
          "Inicio " + fmt(i) + " · " + Math.max(
            ...all.filter((d) => d.i === i).map((d) => d.l),
          ) + " semanas",
          i === id,
        )
      ).join("") +
      '</select><h2>Reserva por semana</h2><span class="tag planned">Objetivo</span> <span class="tag done">Registrado</span><div class="chart">' +
      weeks.map((z) =>
        "<div><b>" + num(z.t) + " / " + num(z.r) + '</b><div class="bars">' +
        [z.t, z.r].map((v) =>
          '<i style="height:' + (v == null ? 0 : Math.max(2, 96 * v / max)) +
          'px"></i>'
        ).join("") + "</div>S" + z.w + "</div>"
      ).join("") + "</div>" +
      weeks.map((z) =>
        '<div class="line"><span>Semana ' + z.w +
        (z.w === base.b ? " · Descarga" : "") + "</span>" + (z.n
          ? btn("pairs:" + z.w, z.n + " series · Δ " + num(z.r - z.t) + " ›")
          : z.s
          ? z.s + " series previstas"
          : "Sin pares") +
        "</div>"
      ).join("") +
      "<small>Si cambió la duración, se agrupan las versiones con el mismo inicio y se muestra la más larga. Δ = registro menos objetivo. Comparamos solo series con ambos datos. La coincidencia por fecha y ejercicio es estimada y se excluyen objetivos ambiguos. En semanas sin pares se muestra la media prevista ponderada por series disponibles. El punto indica dato ausente.</small></article><div>" +
      checks() + signal() + "</div></div>";
  }
  function stats(e) {
    if (p.parcial && cat[e]?.m) return "<small>Equipo por confirmar</small>";
    let rows = entries(e), machines = uniq(rows.map((r) => gear(r.x)));
    if (!rows.length) return "<small>Sin series registradas</small>";
    return machines.map((g) => {
      let a = rows.filter((r) => gear(r.x) === g),
        days = uniq(a.map((r) => r.f)),
        last = a.at(-1).f,
        byDay = (f) =>
          a.filter((r) => r.f === f && valid(r.x[1]) && valid(r.x[2])).map(
            (r) => r.x,
          );
      let latest = byDay(last),
        best = latest.sort((a, b) => b[2] - a[2])[0],
        prev = days.slice(0, -1).reverse().find((f) =>
          byDay(f).some((x) => x[1] === best?.[1])
        );
      let old = prev && best
        ? Math.max(
          ...byDay(prev).filter((x) => x[1] === best[1]).map((x) => x[2]),
        )
        : null;
      return "<small>" +
        (isMachine(e) || machines.length > 1 ? "M" + g + " · " : "") +
        fmt(last) + " · " + (best
          ? best[1] + " kg" + (e.includes("asistid") ? " de asistencia" : "") +
            " · " + (old == null ? "" : old + " → ") + best[2] + " reps" +
            (prev ? " vs. " + fmt(prev) : "")
          : "Sin carga comparable") +
        "</small>";
    }).join("");
  }
  function ids() {
    return uniq([
      ...p.fav,
      ...p.plan.flatMap((d) => d.x.map((x) => x[0])),
      ...p.past.flatMap((d) => d.x.map((x) => x[0])),
      ...p.avoid,
    ]).filter(Boolean);
  }
  function list() {
    let clean = (t) =>
      t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return ids().filter((e) => clean(namePlain(e)).includes(clean(filter))).map(
      (e) => {
        let n = uniq(entries(e).map((r) => gear(r.x))).length;
        return '<div class="line">' +
          btn(
            "ex:" + e,
            pic(e) + "<span>" + name(e) + (p.fav.includes(e) ? " ★" : "") +
              (p.avoid.includes(e) ? " · Evitar" : "") + (isMachine(e) && n
                ? " · " + n + " equipo" + (n > 1 ? "s" : "")
                : "") +
              stats(e) + "</span>",
            "info",
          ) +
          btn(
            "compare:" + e,
            compare.includes(e) ? "✓" : "Comparar",
            compare.includes(e) ? "mint" : "",
          ) + "</div>";
      },
    ).join("") || "Sin coincidencias";
  }
  function exercises() {
    return '<div class="layout"><article><input id="search" type="search" placeholder="Buscar ejercicio" value="' +
      esc(filter) + '"><p>★ ' + p.fav.length + " favoritos declarados · " +
      p.avoid.length + ' para evitar</p><div id="list">' + list() +
      "</div></article><div><article><h2>Comparar ejercicios</h2>Elige dos para revisar el cambio en repeticiones a igual carga dentro de cada equipo. Los kilos de máquinas distintas no son equivalentes." +
      compare.map((e) =>
        "<h3>" + name(e) + "</h3>" + stats(e) + btn("ex:" + e, "Abrir series")
      ).join("") + "</article>" + signal() + "</div></div>";
  }
  function exercise(e) {
    let a = entries(e),
      gs = uniq(a.map((r) => gear(r.x))),
      t = cat[e]?.steps || [];
    modal(
      name(e),
      pic(e) + "<p>" +
        (p.fav.includes(e)
          ? "★ Favorito declarado"
          : p.avoid.includes(e)
          ? "Prefiere evitarlo"
          : "Sin preferencia registrada") +
        "</p>" + stats(e) +
        (t.length
          ? "<details><summary>Cómo hacerlo</summary><ol>" + t.map((s) =>
            "<li>" + esc(s) + "</li>"
          ).join("") + "</ol></details>"
          : "") +
        (isMachine(e)
          ? "<p>" + gs.length +
            " equipos según Entreno. Los registros sin número se agrupan en M1 por defecto. Verifica el equipo antes de comparar.</p>"
          : "") +
        gs.map((g) =>
          "<h3>" + (isMachine(e) ? "Máquina " + g : "Historial") + "</h3>" +
          uniq(a.filter((r) => gear(r.x) === g).map((r) => r.f)).reverse().map(
            (f) =>
              '<div class="line">' + btn("jump:" + f, fmt(f)) + "<span>" +
              a.filter((r) => r.f === f && gear(r.x) === g).map(({ x }) =>
                (x[1] ?? "·") + " kg × " + (x[2] ?? "·") + " · RIR " +
                (x[3] ?? "·") + (x[4] != null ? " / meta " + x[4] : "")
              ).join("<br>") + "</span></div>",
          ).join("")
        ).join("") + "<h3>Próximas sesiones</h3>" +
        p.plan.filter((q) => q.x.some((x) => x[0] === e)).map((q) =>
          btn("jump:" + q.f, fmt(q.f) + " · " + esc(q.t))
        ).join(" "),
    );
  }
  function signal() {
    let w = p.well.at(-1),
      e = ids().find((e) => uniq(entries(e).map((r) => gear(r.x))).length > 1);
    return '<article class="dark"><div class="row"><b>Antes de cambiar el plan</b>' +
      btn("tab:3", "Ver guía ›") + "</div><p>" + (e
        ? name(e) +
          " tiene registros en equipos distintos. Compara cada máquina por separado. " +
          btn("ex:" + e, "Ver equipos")
        : "Comprueba si cambió la carga, la técnica o el equipo.") +
      "</p><small>" + (w
        ? "Bienestar del " + fmt(w.f) + " · " + w.p + "/100" +
          (w.f !== today ? " · Sin registro de hoy" : "")
        : "Sin datos diarios disponibles") +
      "</small></article>";
  }
  function guide() {
    let rows = pairs(),
      diff = avg(rows.map((r) => r.r - r.t)),
      last = p.well.at(-1);
    return '<div class="layout"><div>' + signal() +
      "<article><h2>¿Se cumple la reserva prevista?</h2><p>" +
      (rows.length
        ? rows.length + " series comparables · diferencia media " + num(diff) +
          " reps. Un RIR menor al objetivo indica que quedaron menos repeticiones de las previstas."
        : "Faltan series con objetivo y registro.") +
      "</p>Abre el mesociclo, revisa las semanas con diferencias y confirma equipo y descanso antes de ajustar la carga.<p>" +
      btn("tab:1", "Ver semanas") +
      "</p><h3>¿Cambio el ejercicio?</h3><p>Compara las últimas series a igual carga y equipo. Pregunta por la preferencia si no está declarada. Puedes reemplazar o quitar un ejercicio en la fecha elegida sin cambiar otras semanas.</p>" +
      btn("tab:2", "Comparar ejercicios") + " " +
      btn("tab:0", "Editar calendario") + "</article>" + checks() +
      "</div><article><h2>Estado diario</h2><p>" +
      (last
        ? "Último registro · " + fmt(last.f) +
          (last.f !== today
            ? ". Pregunta cómo está hoy antes de usar este dato."
            : "")
        : "Sin registros") +
      "</p><small>Bienestar sobre 100. Cansancio y ánimo de 1 a 5. Los días sin datos no se rellenan.</small>" +
      p.well.slice().reverse().map((w) =>
        '<div class="line">' + btn("jump:" + w.f, fmt(w.f)) + "<span><b>" +
        w.p +
        '/100</b><div style="background:#ecf1ef"><div style="height:6px;background:#00846a;width:' +
        Number(w.p) + '%"></div></div><small>Sueño ' + (w.h ?? "·") +
        " h · Cansancio " + (w.c ?? "·") + " · Ánimo " + (w.m ?? "·") +
        "</small></span></div>"
      ).join("") + "</article></div>";
  }
  function jump(f) {
    D.close();
    sel = f;
    view = f.slice(0, 7) + "-01";
    tab = 0;
    source = "";
    render();
    if (innerWidth < 881) $("#detail").scrollIntoView?.();
  }
  function ai() {
    let rows = pairs(),
      data = {
        series: rows.length,
        objetivo: avg(rows.map((z) => z.t)),
        registrado: avg(rows.map((z) => z.r)),
        pruebas: tests().map((z) => [z.c.predichas, z.c.reales]),
      };
    let message =
      "Analiza estos datos de entrenamiento. Da una observación, sus límites y una pregunta para el alumno. Los RIR se emparejan por fecha y ejercicio. Cada prueba indica repeticiones previstas y realizadas. " +
      JSON.stringify(data);
    modal(
      "Segunda opinión · OpenAI",
      "<p>" +
        (ask
          ? "Consulta desde Entreno con estos números."
          : "Copia privada sin conexión a la API. Copia esta consulta sin nombres para revisarla en ChatGPT.") +
        '</p><aside class="hint">' + esc(message) + "</aside>" +
        btn("copy", "Copiar consulta") + " " +
        (ask ? btn("send", "Consultar con mi cuenta", "primary") : "") +
        '<p id="answer"></p>',
    );
    $("[data-go=copy]").onclick = async () => {
      try {
        await navigator.clipboard.writeText(message);
        $("#answer").textContent = "Copiado";
      } catch {
        $("#answer").textContent = "Selecciona y copia el texto de arriba.";
      }
    };
    if (ask) {
      $("[data-go=send]").onclick = async (ev) => {
        let target = $("#answer");
        ev.target.disabled = true;
        target.textContent = "Consultando…";
        try {
          target.textContent = await ask(data);
        } catch {
          target.textContent =
            "No se pudo consultar. Verifica tu acceso y autorización de IA.";
        }
      };
    }
  }
  function go(id) {
    let [op, v] = id.split(":"), q = future(sel);
    switch (op) {
      case "close":
        D.close();
        return;
      case "exit":
        exit();
        return;
      case "tab":
        tab = +v;
        source = "";
        cycle = "";
        window.scrollTo(0, 0);
        break;
      case "month":
        view = inc(view, +v < 0 ? -1 : 32).slice(0, 7) + "-01";
        break;
      case "day":
        return source ? relocate(source, v) : jump(v);
      case "jump":
      case "week":
        return jump(v);
      case "today":
        return jump(today);
      case "move":
        source = sel;
        window.scrollTo(0, 0);
        break;
      case "bring":
        return modal(
          "Traer a " + fmt(sel),
          p.plan.map((d) =>
            btn("bringFrom:" + d.f, fmt(d.f) + " · " + esc(d.t))
          ).join(" ") || "Sin sesiones futuras",
        );
      case "bringFrom":
        return relocate(v, sel);
      case "cancel":
        source = "";
        D.close();
        break;
      case "dismiss":
        flash = "";
        break;
      case "edit":
      case "fix":
        return edit(+v, op === "fix");
      case "replace":
        return picker(+v);
      case "add":
        return picker(-1);
      case "remove":
        modal(
          "Quitar de esta sesión",
          name(q.x[v][0]) + " · " + fmt(sel) + "<p>" +
            (q.x.length === 1
              ? "Es el último ejercicio. Se quitará la sesión del borrador."
              : "Se conservan los demás días.") +
            "</p>" + btn("confirmRemove", "Confirmar", "danger"),
        );
        $("[data-go=confirmRemove]").onclick = () =>
          change("Ejercicio retirado el " + fmt(sel), () => {
            q.x.splice(+v, 1);
            if (!q.x.length) p.plan.splice(p.plan.indexOf(q), 1);
          });
        return;
      case "new":
        return change("Nueva sesión el " + fmt(sel), () => {
          let z = first(),
            w = z?.i ? 1 + Math.floor((date(sel) - date(z.i)) / 604800000) : 0;
          p.plan.push({
            f: sel,
            t: "Sesión libre",
            x: [],
            ...(w > 0 && w <= z.l ? { w, i: z.i, b: z.b, l: z.l } : {}),
          });
        });
      case "log":
        return modal(
          "Borradores locales",
          undo.length
            ? undo.map((u) => "<p>" + esc(u.label) + "</p>").join("") +
              btn("undo", "Deshacer último cambio", "primary")
            : "Aún no hay cambios.",
        );
      case "undo": {
        let u = undo.pop();
        people[idx] = p = JSON.parse(u.data);
        flash = "Cambio deshecho";
        source = "";
        return jump(u.sel);
      }
      case "compare":
        compare = compare.includes(v)
          ? compare.filter((e) => e !== v)
          : [...compare.slice(-1), v];
        break;
      case "ex":
        return exercise(v);
      case "pairs": {
        let i = cycle ||
          [...p.plan, ...p.past].filter((d) => d.i && d.w).map((d) => d.i)
            .sort().at(-1);
        let rs = pairs().filter((r) => r.i === i && r.w === +v);
        return modal(
          "Semana " + v + " · Objetivo → registro",
          "<small>Coincidencias estimadas. Una fila por serie.</small>" +
            rs.map((r) =>
              '<div class="line">' + btn("jump:" + r.f, fmt(r.f)) + "<span>" +
              name(r.e) + "</span>" + r.t + " → " + r.r + "</div>"
            ).join(""),
        );
      }
      case "ai":
        return ai();
      default:
        return;
    }
    render();
  }
  document.onclick = (ev) => {
    let b = ev.target.closest("[data-go]");
    if (b) go(b.dataset.go);
  };
  document.ondragstart = (ev) => {
    let b = ev.target.closest(".day[draggable=true]");
    if (b) ev.dataTransfer.setData("text/plain", b.dataset.go.slice(4));
  };
  document.ondragover = (ev) => {
    if (ev.target.closest(".day")) ev.preventDefault();
  };
  document.ondrop = (ev) => {
    let b = ev.target.closest(".day");
    if (b) {
      ev.preventDefault();
      relocate(ev.dataTransfer.getData("text/plain"), b.dataset.go.slice(4));
    }
  };
  choose(idx);
}
