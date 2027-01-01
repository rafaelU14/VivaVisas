const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const BASE_URL = `${API_URL}/api/citas`;
const PAGE_SIZE = 100;

async function request(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Error en la solicitud de citas.');
    error.status = response.status;
    error.field = data.field;
    throw error;
  }

  return data;
}

const toIso = (value) => new Date(value).toISOString();

export function toAppointment(row) {
  return {
    id: String(row.id),
    clientId: row.clientId,
    clientName: row.clientName || 'Cliente sin nombre',
    advisorId: row.advisorId,
    service: row.service,
    applicants: row.applicantsCount,
    modality: row.modality,
    location: row.locationOrLink,
    estimatedFee: row.estimatedFee == null ? null : `$${Number(row.estimatedFee)} USD`,
    start: row.startTime,
    end: row.endTime,
    status: row.status,
    notes: row.notes ?? '',
    rescheduleCount: row.rescheduleCount,
    changeReason: row.changeReason,
    syncStatus: row.syncStatus,
  };
}

export async function getAppointments({ token, from, to, signal }) {
  const all = [];
  let page = 1;

  for (;;) {
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (from) params.set('from', from);
    if (to) params.set('to', to);

    const data = await request(`${BASE_URL}?${params}`, token, { signal });
    all.push(...data.data);

    if (data.data.length < PAGE_SIZE) break;
    page += 1;
  }

  return all.map(toAppointment);
}

export function getAvailability({ token, fecha, duracion = 60, asesorId }) {
  const params = new URLSearchParams({ fecha, duracion: String(duracion) });
  if (asesorId) params.set('asesorId', String(asesorId));
  return request(`${BASE_URL}/disponibilidad?${params}`, token);
}

export function createAppointment({ token, body }) {
  return request(BASE_URL, token, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function rescheduleAppointment({ token, id, startTime, endTime, motivo }) {
  return request(`${BASE_URL}/${id}/reprogramar`, token, {
    method: 'PATCH',
    body: JSON.stringify({
      startTime: toIso(startTime),
      endTime: toIso(endTime),
      motivo,
    }),
  });
}

export function cancelAppointment({ token, id, motivo }) {
  return request(`${BASE_URL}/${id}/cancelar`, token, {
    method: 'PATCH',
    body: JSON.stringify({ motivo }),
  });
}

export function changeAppointmentStatus({ token, id, estado }) {
  return request(`${BASE_URL}/${id}/estado`, token, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  });
}