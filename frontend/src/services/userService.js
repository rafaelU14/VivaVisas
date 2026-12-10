const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const BASE_URL = `${API_URL}/api/usuarios`;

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
    const error = new Error(data.error || 'Error en la solicitud de usuarios.');
    error.status = response.status;
    error.field = data.field;
    throw error;
  }

  return data;
}

export function getUsers({ token, page = 1, limit = 20, search = '', signal }) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) {
    params.set('search', search.trim());
  }
  return request(`${BASE_URL}?${params.toString()}`, token, { signal });
}

export function createUser({ token, payload }) {
  return request(BASE_URL, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUser({ token, id, payload }) {
  return request(`${BASE_URL}/${id}`, token, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function toggleUserStatus({ token, id, status }) {
  return request(`${BASE_URL}/${id}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
