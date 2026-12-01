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

export function upload(path, formData, { onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api${path}`);
    xhr.withCredentials = true;
    xhr.responseType = "json";
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.loaded / event.total);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.response);
        return;
      }
      if (xhr.status === 401) {
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
      const message =
        xhr.status === 413 && typeof xhr.response?.detail !== "string"
          ? "Fichier trop lourd."
          : messageFrom(xhr.status, xhr.response);
      reject(new ApiError(xhr.status, message));
    };
    xhr.onerror = () => reject(new ApiError(0, "Connexion au serveur impossible."));
    xhr.onabort = () => reject(new DOMException("Envoi annulé.", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(formData);
  });
}
