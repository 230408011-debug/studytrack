import crypto from 'node:crypto';

// Password hashing (one-way, NOT reversible encryption):
// Uses Node.js built-in scrypt (memory-hard KDF) with a unique 16-byte random salt per user.
// Stored in SQLite users.passwordHash as "salt:derivedKeyHex".
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

// Hash verification during login (POST /api/auth/login):
// Re-derives the hash using the stored salt and compares with crypto.timingSafeEqual
// to prevent timing attacks.
export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) {
    return false;
  }
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  if (derived.length !== stored.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, stored);
}

// Generates a 256-bit cryptographically random session token stored in SQLite sessions table.
export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice(7).trim() || null;
}

// Auth middleware protecting /api/courses and /api/tasks:
// Reads "Authorization: Bearer <token>", validates against SQLite sessions table,
// and attaches req.user (otherwise rejects with 401 Unauthorized).
export function createRequireAuth(db) {
  return async function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const row = await db.get(
      `
        SELECT
          u.id,
          u.name,
          u.email,
          u.notes,
          u.notesUpdatedAt,
          u.createdAt
        FROM sessions s
        INNER JOIN users u ON u.id = s.userId
        WHERE s.token = ?
      `,
      [token]
    );

    if (!row) {
      return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
    }

    req.user = row;
    req.sessionToken = token;
    return next();
  };
}
