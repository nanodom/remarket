import { CAT, COLORES_RUTA, esc, clp, f1, stc } from './config.js';

export function vLogin() {
  return `<div class="box login-wrapper">
    <h2>Acceso Restringido</h2>
    <p><small>Ingrese sus credenciales de la empresa para acceder a ReMarket 2.0.</small></p>
    <form id="form-login">
      <label>Usuario<input name="username" required autocomplete="username"></label>
      <label>Contraseña<input name="password" type="password" required autocomplete="current-password"></label>
      <button class="b" style="width:100%">Ingresar</button>
    </form>
  </div>`;
}

export function vRegistrar(places) {
  const don = places.filter(p => p.tipo === "donante");
  const ben = places.filter(p => p.tipo === "beneficiario");

  return `<div class="g g2">
    <form class="box" id="form-registrar">
      <h3>Registrar producto disponible</h3>
      <label>Producto<input name="nom" required placeholder="Ej: Leche UHT"></label>
      <label>Categoría<select name="cat">${CAT.map(c => `<option>${c}</option>`).join("")}</select></label>
      <label>Cantidad (kg)<input name="kg" type="number" min="0.5" step="0.5" value="20" required><small id="error-kg" class="form-error" role="alert"></small></label>
      <label>Condición<select name="estado"><option>Bueno</option><option>Próximo a vencer</option><option>Regular</option></select></label>
      <label>Fecha de vencimiento (vacío si no vence)<input name="vence" type="date"><small id="error-vence" class="form-error" role="alert"></small></label>
      <label>Donante (punto de retiro)<select name="don">${don.map(d => `<option value="${d.id}">${esc(d.nombre)}</option>`).join("")}</select></label>
      <button class="b">Registrar producto</button>
    </form>

    <div class="g">
      <form class="box" id="form-lugar">
        <h3>Agregar donante o beneficiario</h3>
        <label>Tipo
          <select name="tipo" id="tipo-lugar-select">
            <option value="donante">Donante</option>
            <option value="beneficiario">Beneficiario</option>
          </select>
        </label>
        <label>Nombre<input name="nombre" required></label>
        <label>Comuna
          <select name="ciudad">
            <option value="la_serena">La Serena</option>
            <option value="coquimbo">Coquimbo</option>
          </select>
        </label>
        <label>Dirección<input name="direccion" required placeholder="Escribe una calle, número o lugar"></label>
        <button class="b s" type="button" id="btn-buscar-direccion">Buscar direcciones en el mapa</button>
        <p id="estado-direccion" class="address-status" role="status" aria-live="polite"></p>
        <div id="resultados-direccion" class="address-results"></div>
        <input type="hidden" name="direccion_lat">
        <input type="hidden" name="direccion_lng">
        <div id="bf" style="display:none">
          <label>Personas atendidas<input name="personas" type="number" min="0" value="0"></label>
          <label>Capacidad (kg)<input name="cap" type="number" min="0" value="100"></label>
          <label class="ck"><input type="checkbox" name="frio">Cuenta con cadena de frío</label>
          <label>Necesita</label>${CAT.map(c => `<label class="ck"><input type="checkbox" name="nec" value="${c}">${c}</label>`).join("")}
        </div>
        <button class="b">Buscar y agregar</button>
      </form>
      <div class="box">
        <h3>Actores del modelo</h3>
        <p><b>Donantes:</b> ${don.map(d => esc(d.nombre)).join(", ") || "—"}.</p>
        <p><b>Beneficiarios:</b> ${ben.map(d => esc(d.nombre)).join(", ") || "—"}.</p>
      </div>
    </div>
  </div>`;
}

export function vClasificar(prods) {
  return `<div class="box">
    <h3>Clasificación y prioridad</h3>
    <div class="sc">
      <table>
        <tr><th>Producto</th><th>Categoría</th><th>kg</th><th>Estado</th><th>Vence en</th><th>Puntaje</th><th>Prioridad</th></tr>
        ${prods.map(p => {
          const vencimiento = p.dias === 999
            ? "No vence"
            : p.dias < 0
              ? `Vencido hace ${Math.abs(p.dias)} d`
              : p.dias === 0
                ? "Vence hoy"
                : p.dias === 1
                  ? "Vence mañana"
                  : `Vence en ${p.dias} d`;
          const claseVencimiento = p.dias < 0 ? "vencido" : p.dias <= 7 ? "por-vencer" : "";
          return `<tr><td>${esc(p.nombre)}</td><td>${esc(p.categoria)}</td><td>${p.kg}</td><td>${esc(p.estado)}</td><td><span class="tag ${claseVencimiento}">${vencimiento}</span></td><td>${p.puntaje}</td><td><span class="tag ${p.prioridad}">${p.prioridad}</span></td></tr>`;
        }).join("")}
      </table>
    </div>
    <p><small>Puntaje = peso de categoría (perecible 30, no perecible o higiene 20, abrigo 10) + urgencia por vencimiento (≤2 días: 15, ≤7 días: 8) + estado (próximo a vencer +10, regular −3). Alta ≥35, Media ≥20.</small></p>
  </div>`;
}

export function vAsignar(places, prods) {
  const dis = prods.filter(p => p.status === "Disponible").length;
  return `<div class="box">
    <h3>Asignación de destinatarios</h3>
    <p>${dis} productos disponibles. Se asigna por prioridad al beneficiario más cercano que necesite la categoría, tenga capacidad y, para perecibles, cadena de frío.</p>
    <button class="b" id="btn-asignar">Asignar automáticamente</button>
  </div>
  <div class="box sc mt">
    <h3>Beneficiarios</h3>
    <table>
      <tr><th>Organización</th><th>Personas</th><th>Necesita</th><th>Frío</th><th>Carga / capacidad</th></tr>
      ${places.filter(p => p.tipo === "beneficiario").map(r => {
        const c = prods.filter(p => p.destino_id === r.id && p.status !== "Entregado").reduce((a, p) => a + p.kg, 0);
        return `<tr><td>${esc(r.nombre)}</td><td>${r.personas}</td><td>${esc(r.necesidades.join(", "))}</td><td>${r.frio ? "Sí" : "No"}</td><td>${c} /${r.capacidad_kg} kg</td></tr>`;
      }).join("")}
    </table>
  </div>`;
}

export function vFlota(vehs, edit) {
  const v = edit || { nombre: "", patente: "", capacidad_kg: 1000, tiene_frio: false,
    costo_km: 450, costo_fijo: 0, turno_inicio: "08:00", turno_fin: "18:00", activo: true };
  return `<div class="g g2">
    <form class="box" id="form-vehiculo" data-id="${edit ? esc(edit.id) : ""}">
      <h3>${edit ? "Editar vehículo" : "Agregar vehículo"}</h3>
      <label>Nombre<input name="nombre" required maxlength="100" value="${esc(v.nombre)}" placeholder="Ej: Furgón 1"></label>
      <label>Patente<input name="patente" maxlength="20" value="${esc(v.patente || "")}"></label>
      <label>Capacidad (kg)<input name="cap" type="number" min="1" step="1" required value="${v.capacidad_kg}"></label>
      <label>Costo por km (CLP)<input name="ckm" type="number" min="0" step="1" required value="${v.costo_km}"></label>
      <label>Costo fijo por uso (CLP)<input name="cfijo" type="number" min="0" step="1" required value="${v.costo_fijo}"></label>
      <label>Inicio de turno<input name="ini" type="time" required value="${v.turno_inicio}"></label>
      <label>Fin de turno<input name="fin" type="time" required value="${v.turno_fin}"></label>
      <label class="ck"><input type="checkbox" name="frio" ${v.tiene_frio ? "checked" : ""}>Cuenta con cadena de frío</label>
      <label class="ck"><input type="checkbox" name="activo" ${v.activo ? "checked" : ""}>Activo</label>
      <div class="fx">
        <button class="b">${edit ? "Guardar cambios" : "Agregar vehículo"}</button>
        ${edit ? `<button type="button" class="b s" id="btn-cancelar-veh">Cancelar</button>` : ""}
      </div>
    </form>
    <div class="box sc">
      <h3>Flota (${vehs.filter(x => x.activo).length} activos de ${vehs.length})</h3>
      <table>
        <tr><th>Vehículo</th><th>Cap.</th><th>Frío</th><th>Costo</th><th>Turno</th><th>Estado</th><th></th></tr>
        ${vehs.map(x => `<tr>
          <td>${esc(x.nombre)}<br><small>${esc(x.patente)}</small></td>
          <td>${x.capacidad_kg} kg</td>
          <td>${x.tiene_frio ? "Sí" : "No"}</td>
          <td>${clp(x.costo_km)}/km<br><small>+ ${clp(x.costo_fijo)} fijo</small></td>
          <td>${x.turno_inicio}–${x.turno_fin}</td>
          <td><span class="tag ${x.activo ? "Disponible" : "Media"}">${x.activo ? "Activo" : "Inactivo"}</span></td>
          <td class="fx"><button class="b s btn-editar-veh" data-id="${esc(x.id)}">Editar</button>
              <button class="b s btn-borrar-veh" data-id="${esc(x.id)}">Eliminar</button></td>
        </tr>`).join("") || `<tr><td colspan="7">Sin vehículos registrados.</td></tr>`}
      </table>
    </div>
  </div>`;
}

export function vRutas(plan) {
  const r = plan;
  const kpis = r ? [
    ["Vehículos en ruta", r.rutas.length],
    ["Distancia total", f1(r.km) + " km"],
    ["Jornada estimada", Math.round(r.minutos) + " min"],
    ["Costo total", clp(r.costo)],
    ["Costo por retiro", clp(r.costo_por_retiro)],
    ["Ahorro vs. un viaje por envío", f1(r.ahorro_km) + " km"]
  ] : [];
  const color = i => COLORES_RUTA[i % COLORES_RUTA.length];

  return `<div class="box">
    <h3>Planificación de rutas</h3>
    <p>El optimizador reparte los envíos entre los vehículos activos según capacidad, cadena de frío, costo por km y duración del turno. Los tiempos y distancias salen de la red vial real (OSRM). Los envíos que no caben quedan como Asignados.</p>
    <div class="fx">
      <button class="b" id="btn-planificar">Planificar rutas con productos asignados</button>
      ${r ? `<button class="b s" id="btn-simular">▶ Simular recorrido</button>
      <button class="b s" id="btn-pausa">⏸ Pausar</button>
      <label style="margin:0;display:flex;gap:6px;align-items:center">Velocidad
        <select id="sim-vel" style="width:auto">
          <option value="1">1×</option><option value="2">2×</option><option value="4">4×</option><option value="8">8×</option>
        </select>
      </label>` : ""}
    </div>
  </div>
  ${r && r.fuente !== "osrm" ? `<div class="box mt" style="border-color:var(--er)">
    <b>Las rutas se dibujan en línea recta.</b> OSRM no respondió, así que las distancias y tiempos son estimados.
    Revisa <code>OSRM_URL</code> y la terminal del servidor.
  </div>` : ""}
  ${r ? `<div class="box sc mt">
    <h3>Rutas por vehículo</h3>
    <table>
      <tr><th></th><th>Vehículo</th><th>Retiros</th><th>km</th><th>Min</th><th>Costo</th><th>Carga máx.</th><th>Ahorro</th></tr>
      ${r.rutas.map((x, i) => `<tr>
        <td><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${color(i)}"></span></td>
        <td>${x.vehiculo ? esc(x.vehiculo.nombre) + `<br><small>${esc(x.vehiculo.patente)}${x.vehiculo.tiene_frio ? " · frío" : ""}</small>` : "Plan anterior (sin vehículo)"}</td>
        <td>${x.retiros}</td><td>${f1(x.km)}</td><td>${Math.round(x.minutos)}</td><td>${clp(x.costo)}</td>
        <td>${x.carga_max_kg} kg${x.vehiculo ? ` / ${x.vehiculo.capacidad_kg} (${x.utilizacion}%)` : ""}</td>
        <td>${f1(x.ahorro_km)} km</td>
      </tr>`).join("")}
    </table>
  </div>
  ${r.rutas.map(x => `<details class="box mt">
    <summary><b>Paradas · ${x.vehiculo ? esc(x.vehiculo.nombre) : "Plan anterior"}</b></summary>
    <div class="sc"><table>
      <tr><th>#</th><th>Min desde salida</th><th>Tipo</th><th>Lugar</th><th>kg</th><th>A bordo</th></tr>
      ${x.paradas.map((p, j) => `<tr><td>${j + 1}</td><td>${p.min ?? "—"}</td><td>${esc(p.tipo)}</td><td>${esc(p.nombre)}</td><td>${p.kg ?? "—"}</td><td>${p.carga ?? "—"}</td></tr>`).join("")}
    </table></div>
  </details>`).join("")}` : ""}`;
}

export function vSeg(prods, places) {
  const P = id => places.find(p => p.id === id) || { nombre: "—", personas: 0 };
  return `<div class="box sc">
    <h3>Seguimiento de retiros y entregas</h3>
    <table>
      <tr><th>Producto</th><th>kg</th><th>Origen</th><th>Destino</th><th>Estado</th><th></th></tr>
      ${prods.map(p => `<tr>
        <td>${esc(p.nombre)}</td>
        <td>${p.kg}</td>
        <td>${esc(P(p.donante_id).nombre)}</td>
        <td>${p.destino_id ? esc(P(p.destino_id).nombre) : "—"}</td>
        <td><span class="tag ${stc(p.status)}">${p.status}</span></td>
        <td>${p.status === "En ruta"
          ? `<button class="b s btn-entregar" data-id="${esc(p.id)}">Marcar entregado</button>`
          : p.status === "Entregado" && p.donante_id
            ? `<button class="b s btn-certificado" data-donante-id="${esc(p.donante_id)}">Descargar certificado</button>`
            : ""}</td>
      </tr>`).join("")}
    </table>
  </div>`;
}

export function vInd(ind, prods) {
  const k = ind;
  const kc = CAT.map(c => [c, prods.filter(p => p.status === "Entregado" && p.categoria === c).reduce((a, p) => a + p.kg, 0)]);
  const mx = Math.max(1, ...kc.map(a => a[1]));

  return `<div class="g g5">${[["Kilómetros recorridos", f1(k.km_recorridos) + " km"], ["Costo por retiro", clp(k.costo_por_retiro)], ["Tiempo de entrega", f1(k.tiempo_entrega_horas) + " h"], ["Kilogramos recuperados", f1(k.kg_recuperados) + " kg"], ["Beneficiarios", k.beneficiarios_org + " org. · " + k.beneficiarios_personas + " personas"]].map(a => `<div class="box kpi"><b style="font-size:22px">${a[1]}</b><span>${a[0]}</span></div>`).join("")}</div>
  <div class="g g2 mt">
    <div class="box">
      <h3>Kilogramos entregados por categoría</h3>
      ${kc.map(a => `<div class="bar"><em>${a[0]}</em><i style="width:${a[1] / mx * 50}%"></i>${a[1]} kg</div>`).join("")}
    </div>
    <div class="box sc">
      <h3>Definición de indicadores</h3>
      <table>
        <tr><th>Indicador</th><th>Fórmula</th></tr>
        <tr><td>Km recorridos</td><td>Σ distancia real por calle de las rutas, km</td></tr>
        <tr><td>Costo por retiro</td><td>Σ (km × tarifa del vehículo + costo fijo del vehículo + retiros × ${clp(k.fijo_retiro)}) ÷ retiros, CLP</td></tr>
        <tr><td>Tiempo de entrega</td><td>promedio (entrega − solicitud), horas</td></tr>
        <tr><td>Kg recuperados</td><td>Σ kg de productos entregados</td></tr>
        <tr><td>Beneficiarios</td><td>organizaciones distintas con entrega y suma de sus personas</td></tr>
      </table>
    </div>
  </div>`;
}