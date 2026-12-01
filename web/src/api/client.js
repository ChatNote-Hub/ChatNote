export const UNAUTHORIZED_EVENT = "chatnote:unauthorized";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function messageFrom(status, data) {
  if (typeof data?.detail === "string") {
    return data.detail;
  }
  if (status === 422) {
    return "Certaines informations sont invalides.";
  }
  if (status >= 500) {
    return "Le serveur ne répond pas correctement, réessayez dans un instant.";
  }
  return "Une erreur est survenue.";
}

export async function request(path, { method = "GET", body, query, signal } = {}) {
  const url = new URL(`/api${path}`, window.location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, value);
    }
  });

  let response;
  try {
    response = await fetch(url, {
      method,
      signal,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, "Connexion au serveur impossible.");
  }

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && path !== "/auth/login") {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new ApiError(response.status, messageFrom(response.status, data));
  }
  return data;
}
