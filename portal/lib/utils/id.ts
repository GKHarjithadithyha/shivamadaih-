import { customAlphabet, nanoid } from "nanoid";

const SAFE_TOKEN_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const generateSafeToken = customAlphabet(SAFE_TOKEN_ALPHABET, 21);

export function createUniqueId(size = 21): string {
  return nanoid(size);
}

export function createStorageObjectKey(size = 21): string {
  return generateSafeToken(size);
}
