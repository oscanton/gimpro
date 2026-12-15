import { getActiveLocalProfile } from "./db.js";

/** A local guest identity is not a remote authentication credential. */
export async function getLocalProfile() {
  return getActiveLocalProfile();
}
