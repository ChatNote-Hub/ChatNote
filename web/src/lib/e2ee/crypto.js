const CURVE = { name: "ECDH", namedCurve: "P-256" };
const PBKDF2_ITERATIONS = 600000;
const INFO = "chatnote/e2ee/v1";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function toBase64(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

export function fromBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function random(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

async function passphraseKey(passphrase, salt, iterations) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function createIdentity(passphrase) {
  const pair = await crypto.subtle.generateKey(CURVE, true, ["deriveBits"]);
  const publicKey = toBase64(await crypto.subtle.exportKey("spki", pair.publicKey));
  const pkcs8 = await crypto.subtle.exportKey("pkcs8", pair.privateKey);
  const sauvegarde = await wrapPrivate(pkcs8, passphrase);
  const privateKey = await importPrivate(pkcs8);
  return { publicKey, privateKey, sauvegarde };
}

async function wrapPrivate(pkcs8, passphrase) {
  const salt = random(16);
  const iv = random(12);
  const key = await passphraseKey(passphrase, salt, PBKDF2_ITERATIONS);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, pkcs8);
  return { sel: toBase64(salt), iterations: PBKDF2_ITERATIONS, iv: toBase64(iv), donnees: toBase64(data) };
}

async function unwrapPrivate(sauvegarde, passphrase) {
  const key = await passphraseKey(passphrase, fromBase64(sauvegarde.sel), sauvegarde.iterations);
  try {
    return await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(sauvegarde.iv) },
      key,
      fromBase64(sauvegarde.donnees)
    );
  } catch {
    throw new Error("Code secret incorrect.");
  }
}

function importPrivate(pkcs8) {
  return crypto.subtle.importKey("pkcs8", pkcs8, CURVE, false, ["deriveBits"]);
}

export async function unlockIdentity(sauvegarde, passphrase) {
  return importPrivate(await unwrapPrivate(sauvegarde, passphrase));
}

export async function rewrapIdentity(sauvegarde, oldPassphrase, newPassphrase) {
  return wrapPrivate(await unwrapPrivate(sauvegarde, oldPassphrase), newPassphrase);
}

export function importPublic(spki) {
  return crypto.subtle.importKey("spki", fromBase64(spki), CURVE, false, []);
}

export function keyLabel(versions) {
  return Object.entries(versions)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([userId, version]) => `${userId}:${version}`)
    .join("|");
}

export async function conversationKey(privateKey, peerPublic, conversationId, versions) {
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: peerPublic }, privateKey, 256);
  const material = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: encoder.encode(conversationId),
      info: encoder.encode(`${INFO}/${keyLabel(versions)}`)
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function seal(key, value, context) {
  const iv = random(12);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(context) },
    key,
    encoder.encode(JSON.stringify(value))
  );
  return { iv: toBase64(iv), donnees: toBase64(data) };
}

export async function open(key, envelope, context) {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(envelope.iv), additionalData: encoder.encode(context) },
    key,
    fromBase64(envelope.donnees)
  );
  return JSON.parse(decoder.decode(plain));
}

export async function sealFile(blob) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = random(12);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await blob.arrayBuffer());
  const raw = await crypto.subtle.exportKey("raw", key);
  return { blob: new Blob([data], { type: "application/octet-stream" }), cle: toBase64(raw), iv: toBase64(iv) };
}

export async function openFile(buffer, cle, iv, type) {
  const key = await crypto.subtle.importKey("raw", fromBase64(cle), "AES-GCM", false, ["decrypt"]);
  const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, key, buffer);
  return new Blob([data], { type: type || "application/octet-stream" });
}

export async function safetyNumber(publicKeys) {
  const sorted = [...publicKeys].sort();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(sorted.join("|"))));
  const groups = [];
  for (let index = 0; index < 12; index += 1) {
    const value = ((digest[index * 2] << 8) | digest[index * 2 + 1]) % 100000;
    groups.push(String(value).padStart(5, "0"));
  }
  return groups;
}
