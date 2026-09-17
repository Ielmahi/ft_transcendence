/* Password hashing. argon2id is the agreed algorithm; the parameters below are
   the OWASP baseline and are stored inside the hash, so raising them later does
   not invalidate existing passwords. */

import { hash, verify, needsRehash as argonNeedsRehash, argon2id, type HashOptions } from "argon2";

const OPTIONS: HashOptions = {
  type: argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, OPTIONS);
}

export async function verifyPassword(digest: string, plain: string): Promise<boolean> {
  try {
    return await verify(digest, plain);
  } catch {
    return false;
  }
}

/** True when a stored hash predates the current parameters and should be replaced on next login. */
export function needsRehash(digest: string): boolean {
  return argonNeedsRehash(digest, OPTIONS);
}
