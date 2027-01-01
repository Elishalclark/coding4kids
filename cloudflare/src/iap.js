// Checks what Apple signs: StoreKit 2 transactions and App Store Server Notifications V2.
import { X509Certificate, verify as verifySignature } from "node:crypto";

// SHA-256 fingerprint of "Apple Root CA - G3", the root every StoreKit signature chains to.
export const APPLE_ROOT_G3 = "63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79";
export const BUNDLE_ID = "com.cxelerate.kidvibers";

// What can be bought. Prices are set in App Store Connect, never here.
export const IAP_PRODUCTS = {
  "com.kidvibers.app.pro.monthly": { plan: "pro", interval: "month", role: "kid" },
  "com.kidvibers.app.pro.yearly": { plan: "pro", interval: "year", role: "kid" },
  "com.kidvibers.app.family.monthly": { plan: "family", interval: "month", role: "parent" },
  "com.kidvibers.app.family.yearly": { plan: "family", interval: "year", role: "parent" },
  "com.kidvibers.app.teacher.monthly": { plan: "teacher", interval: "month", role: "teacher" },
  "com.kidvibers.app.teacher.yearly": { plan: "teacher", interval: "year", role: "teacher" },
};

// Marker extensions Apple puts in the signing and intermediate certificates, as DER bytes.
const LEAF_MARKER = Buffer.from("060a2a864886f76364060b01", "hex");          // 1.2.840.113635.100.6.11.1
const INTERMEDIATE_MARKER = Buffer.from("060a2a864886f76364060201", "hex");  // 1.2.840.113635.100.6.2.1

const b64url = (s) => Buffer.from(s, "base64url");

// Returns the signed payload, or null if anything about it doesn't check out.
export function verifyAppleJWS(jws, rootFingerprint = APPLE_ROOT_G3) {
  try {
    const [head, body, sig, extra] = String(jws || "").split(".");
    if (!head || !body || !sig || extra !== undefined) return null;
    const header = JSON.parse(b64url(head).toString("utf8"));
    if (header.alg !== "ES256" || !Array.isArray(header.x5c) || header.x5c.length !== 3) return null;
    const [leaf, intermediate, root] = header.x5c.map((c) => new X509Certificate(Buffer.from(c, "base64")));
    if (root.fingerprint256 !== rootFingerprint) return null;
    if (!intermediate.verify(root.publicKey) || !leaf.verify(intermediate.publicKey)) return null;
    const now = Date.now();
    for (const c of [leaf, intermediate, root]) if (now < Date.parse(c.validFrom) || now > Date.parse(c.validTo)) return null;
    if (!Buffer.from(leaf.raw).includes(LEAF_MARKER) || !Buffer.from(intermediate.raw).includes(INTERMEDIATE_MARKER)) return null;
    const ok = verifySignature("sha256", Buffer.from(`${head}.${body}`), { key: leaf.publicKey, dsaEncoding: "ieee-p1363" }, b64url(sig));
    return ok ? JSON.parse(b64url(body).toString("utf8")) : null;
  } catch { return null; }
}
