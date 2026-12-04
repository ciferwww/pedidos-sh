// api/superadmin.js
//
// Autenticación y cambio de contraseña del panel SuperAdmin en el servidor.
// La contraseña nunca se incluye en el bundle del navegador ni en código cliente.
//
// Variables de entorno en Vercel (sin prefijo REACT_APP_):
//   SUPERADMIN_PASSWORD            → Contraseña inicial del SuperAdmin
//   SUPERADMIN_TOKEN_SECRET        → Secreto opcional para firmar la sesión
//   FIREBASE_SERVICE_ACCOUNT_BASE64 → Requerida para guardar cambio de contraseña en Firestore

import crypto from "node:crypto";
import { getAdminDb } from "./_lib/firebaseAdmin.js";

const COOKIE_NAME = "sa_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

function getTokenSecret() {
  const base =
    process.env.SUPERADMIN_TOKEN_SECRET ||
    process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ||
    process.env.SUPERADMIN_PASSWORD;
  if (!base) return EPHEMERAL_SECRET;
  return crypto.createHash("sha256").update(`sa-token::${base}`).digest("hex");
}

function parseCookies(req) {
  const header = req.headers?.cookie || "";
  const out = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function signSession(version = 0) {
  const payload = Buffer.from(
    JSON.stringify({ exp: Date.now() + SESSION_TTL_MS, v: version })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySessionToken(token, expectedVersion = 0) {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number(data.exp) > Date.now() && Number(data.v || 0) === Number(expectedVersion || 0);
  } catch {
    return false;
  }
}

function setSessionCookie(res, req, value, maxAge = 28800) {
  const isHttps =
    req.headers?.["x-forwarded-proto"] === "https" ||
    process.env.NODE_ENV === "production";
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    "HttpOnly",
    "Path=/api",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function safeCompareText(a, b) {
  const da = crypto.createHash("sha256").update(String(a || "")).digest();
  const db = crypto.createHash("sha256").update(String(b || "")).digest();
  return crypto.timingSafeEqual(da, db);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString("hex");
}

async function getStoredAuth() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    return { canPersist: false, docData: null };
  }
  const db = getAdminDb();
  const snap = await db.collection("_private").doc("superadmin").get();
  return {
    canPersist: true,
    docData: snap.exists ? snap.data() : null,
  };
}

async function verifyPassword(candidate) {
  const { canPersist, docData } = await getStoredAuth();
  if (docData?.salt && docData?.hash) {
    const derived = hashPassword(candidate, docData.salt);
    const a = Buffer.from(derived, "hex");
    const b = Buffer.from(docData.hash, "hex");
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    return { configured: true, valid, version: docData.version || 1, canPersist };
  }

  const envPw = process.env.SUPERADMIN_PASSWORD;
  if (!envPw) {
    return { configured: false, valid: false, version: 0, canPersist };
  }
  return {
    configured: true,
    valid: safeCompareText(candidate, envPw),
    version: 0,
    canPersist,
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    const { canPersist, docData } = await getStoredAuth();
    const version = docData?.version || 0;
    const cookies = parseCookies(req);
    const authenticated = verifySessionToken(cookies[COOKIE_NAME], version);

    if (req.method === "GET") {
      return res.status(200).json({ authenticated, canChangePassword: canPersist });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Método no permitido" });
    }

    const { action, password, currentPassword, newPassword } = req.body || {};

    if (action === "logout") {
      setSessionCookie(res, req, "", 0);
      return res.status(200).json({ ok: true });
    }

    if (action === "login") {
      if (typeof password !== "string" || !password) {
        return res.status(400).json({ error: "Ingresa la contraseña." });
      }
      const check = await verifyPassword(password);
      if (!check.configured) {
        return res.status(503).json({
          error: "Acceso no configurado en el servidor.",
        });
      }
      if (!check.valid) {
        return res.status(401).json({ error: "Contraseña incorrecta." });
      }
      setSessionCookie(res, req, signSession(check.version));
      return res.status(200).json({ ok: true, canChangePassword: check.canPersist });
    }

    if (action === "change_password") {
      if (!authenticated) {
        return res.status(401).json({ error: "Sesión expirada. Inicia sesión de nuevo." });
      }
      if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
        return res.status(400).json({ error: "Completa ambos campos de contraseña." });
      }
      if (newPassword.length < 8) {
        return res.status(400).json({ error: "La nueva contraseña debe tener al menos 8 caracteres." });
      }
      const check = await verifyPassword(currentPassword);
      if (!check.configured || !check.valid) {
        return res.status(401).json({ error: "La contraseña actual es incorrecta." });
      }
      if (!canPersist) {
        return res.status(500).json({
          error: "Falta FIREBASE_SERVICE_ACCOUNT_BASE64 en el servidor para guardar la nueva contraseña.",
        });
      }

      const salt = crypto.randomBytes(16).toString("hex");
      const hash = hashPassword(newPassword, salt);
      const nextVersion = (docData?.version || 0) + 1;
      const db = getAdminDb();
      await db.collection("_private").doc("superadmin").set({
        salt,
        hash,
        version: nextVersion,
        updatedAt: new Date(),
      });

      setSessionCookie(res, req, signSession(nextVersion));
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "Acción inválida." });
  } catch (err) {
    console.error("[superadmin-api] error:", err);
    return res.status(500).json({ error: "Error interno del servidor." });
  }
}
