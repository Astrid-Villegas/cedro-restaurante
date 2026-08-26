document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('form-reserva');
  if (!form) return;

  const fechaInput = document.getElementById('fecha');
  const horaSelect = document.getElementById('hora');
  const disponibilidadEl = document.getElementById('disponibilidad');
  const btn = document.getElementById('btn-reservar');
  const msgOk = document.getElementById('msg-ok');
  const msgError = document.getElementById('msg-error');

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  fechaInput.min = hoy.toISOString().slice(0, 10);

  function setInvalid(fieldId, invalid) {
    const el = document.getElementById(fieldId);
    if (el) el.classList.toggle('is-invalid', invalid);
  }

  function esLunes(fechaStr) {
    if (!fechaStr) return false;
    const d = new Date(fechaStr + 'T00:00:00');
    return d.getDay() === 1;
  }

  async function revisarDisponibilidad() {
    disponibilidadEl.textContent = '';
    setInvalid('f-fecha', false);

    if (!fechaInput.value || !horaSelect.value) return;

    if (esLunes(fechaInput.value)) {
      setInvalid('f-fecha', true);
      disponibilidadEl.textContent = 'Cerramos los lunes — elige otro día.';
      disponibilidadEl.style.color = '#b3261e';
      return;
    }

    disponibilidadEl.textContent = 'Consultando disponibilidad…';
    disponibilidadEl.style.color = '';

    try {
      const url = `${window.CEDRO_API}/reservations/availability?fecha=${encodeURIComponent(fechaInput.value)}&hora=${encodeURIComponent(horaSelect.value)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok) {
        disponibilidadEl.textContent = data.error || 'No se pudo consultar la disponibilidad.';
        disponibilidadEl.style.color = '#b3261e';
        return;
      }

      if (data.disponible) {
        disponibilidadEl.textContent = `✔ Horario disponible (${data.restantes} mesas libres).`;
        disponibilidadEl.style.color = '#1F3B2C';
      } else {
        disponibilidadEl.textContent = '✕ Ese horario ya está lleno. Elige otra hora.';
        disponibilidadEl.style.color = '#b3261e';
      }
    } catch (err) {
      disponibilidadEl.textContent = 'No se pudo conectar con el servidor de reservaciones.';
      disponibilidadEl.style.color = '#b3261e';
    }
  }

  fechaInput.addEventListener('change', revisarDisponibilidad);
  horaSelect.addEventListener('change', revisarDisponibilidad);

  function validar() {
    let ok = true;

    const fecha = fechaInput.value;
    const fechaOk = !!fecha && new Date(fecha + 'T00:00:00') >= hoy && !esLunes(fecha);
    setInvalid('f-fecha', !fechaOk);
    if (!fechaOk) ok = false;

    const horaOk = !!horaSelect.value;
    setInvalid('f-hora', !horaOk);
    if (!horaOk) ok = false;

    const personas = parseInt(document.getElementById('personas').value, 10);
    const personasOk = personas >= 1 && personas <= 12;
    setInvalid('f-personas', !personasOk);
    if (!personasOk) ok = false;

    const telefono = document.getElementById('telefono').value.trim();
    const telefonoOk = /^[0-9+()\-\s]{7,20}$/.test(telefono);
    setInvalid('f-telefono', !telefonoOk);
    if (!telefonoOk) ok = false;

    const nombre = document.getElementById('nombre').value.trim();
    const nombreOk = nombre.length >= 2;
    setInvalid('f-nombre', !nombreOk);
    if (!nombreOk) ok = false;

    return ok;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msgOk.classList.remove('is-visible');
    msgError.classList.remove('is-visible');

    if (!validar()) return;

    btn.disabled = true;
    btn.textContent = 'Confirmando…';

    const payload = {
      nombre: document.getElementById('nombre').value.trim(),
      telefono: document.getElementById('telefono').value.trim(),
      fecha: fechaInput.value,
      hora: horaSelect.value,
      personas: parseInt(document.getElementById('personas').value, 10),
      notas: document.getElementById('notas').value.trim(),
    };

    try {
      const res = await fetch(`${window.CEDRO_API}/reservations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        msgError.textContent = data.error || 'No se pudo completar la reservación.';
        msgError.classList.add('is-visible');
        revisarDisponibilidad();
        return;
      }

      msgOk.classList.add('is-visible');
      form.reset();
      fechaInput.min = hoy.toISOString().slice(0, 10);
      disponibilidadEl.textContent = '';
    } catch (err) {
      msgError.textContent = 'No se pudo conectar con el servidor de reservaciones. Intenta de nuevo en un momento.';
      msgError.classList.add('is-visible');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Confirmar reservación';
    }
  });
});
