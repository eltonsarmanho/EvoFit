/** `evofit://polar` in a build, `exp://<host>/--/polar` (or `exps://`) in Expo Go. */
const POLAR_RETURN = /^(evofit:\/\/|exps?:\/\/[^?#]*\/--\/)polar([?#]|$)/;

/**
 * The Polar answer is read by the authentication window, not by a screen: the router ignores it, so the code
 * never becomes a route parameter. An app started by that link opens on the Perfil, where the state shows.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!POLAR_RETURN.test(path)) return path;
  return initial ? '/perfil' : null;
}
