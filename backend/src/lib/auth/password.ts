/* Password hashing. argon2id is the agreed algorithm; the parameters below are
   the OWASP baseline and are stored inside the hash, so raising them later does
   not invalidate existing passwords. */

import { hash, verify, needsRehash as argonNeedsRehash, argon2id, type HashOptions } from "argon2";

const OPTIONS: HashOptions = {
  type: argon2id,//the password hashing algorithm.
  memoryCost: 19456,//how much memory to use during hashing 19MiB
  timeCost: 2,//number of iterations (passes) Argon2 performs over its memory
  parallelism: 1,//use one lane of parallel computation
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

//whether a password hash needs to be updated using your current Argon2 configuration
export function needsRehash(digest: string): boolean {
  return argonNeedsRehash(digest, OPTIONS);
}
