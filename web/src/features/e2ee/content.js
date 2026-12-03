const MAX_SIDE = 2048;
const JPEG_QUALITY = 0.85;
const FILE_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  zip: "application/zip",
  doc: "application/msword",
  xls: "application/vnd.ms-excel",
  ppt: "application/vnd.ms-powerpoint",
  txt: "text/plain",
  csv: "text/csv",
  md: "text/markdown"
};
const MEDIA_TYPES = new Set(["image", "fichier", "vocal"]);

export class UnsupportedInEncryption extends Error {}

export function innerFromBody(body) {
  const type = body.type ?? "texte";
  if (type === "sondage") {
    throw new UnsupportedInEncryption(
      "Les sondages ne sont pas disponibles dans une conversation chiffrée de bout en bout."
    );
  }
  const donnees = {
    cours: body.cours,
    emploi_du_temps: body.jours ? { jours: body.jours } : undefined,
    devoir: body.devoir
  }[type];
  return { type, contenu: body.contenu ?? "", donnees: donnees ?? null };
}

export function isMedia(inner) {
  return MEDIA_TYPES.has(inner.type);
}

export function previewText(inner) {
  const data = inner.donnees ?? {};
  const label = {
    image: "Photo",
    fichier: `Fichier · ${data.nom ?? ""}`,
    vocal: "Message vocal",
    cours: `Cours partagé · ${data.matiere ?? "Cours"}`,
    emploi_du_temps: "Emploi du temps partagé",
    devoir: `Devoir · ${data.matiere ?? "Devoir"}`
  }[inner.type];
  if (!label) {
    return inner.contenu;
  }
  return inner.contenu ? `${label} — ${inner.contenu}` : label;
}

function extension(name) {
  return name.includes(".") ? name.split(".").pop().toLowerCase() : "";
}

async function cleanImage(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (!blob) {
    throw new UnsupportedInEncryption("Cette image n'a pas pu être préparée.");
  }
  return { blob, details: { largeur: width, hauteur: height } };
}

export async function prepareMedia({ file, type, contenu = "", dureeMs }) {
  const baseName = file.name || "fichier";
  if (type === "image") {
    const { blob, details } = await cleanImage(file);
    const nom = `${baseName.replace(/\.[^.]+$/, "") || "photo"}.jpg`;
    return { blob, inner: { type, contenu, donnees: { nom, taille: blob.size, mime: "image/jpeg", ...details } } };
  }
  if (type === "vocal") {
    return {
      blob: file,
      inner: {
        type,
        contenu,
        donnees: {
          nom: "message-vocal",
          taille: file.size,
          mime: file.type || "audio/webm",
          dureeMs: Math.round(dureeMs ?? 0)
        }
      }
    };
  }
  const mime = FILE_TYPES[extension(baseName)];
  if (!mime) {
    throw new UnsupportedInEncryption("Ce type de fichier n'est pas accepté.");
  }
  return {
    blob: file,
    inner: { type: "fichier", contenu, donnees: { nom: baseName.slice(0, 120), taille: file.size, mime } }
  };
}
