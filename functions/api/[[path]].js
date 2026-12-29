import { respond } from '../../edge/api.ts';

export function onRequest({ request, env }) {
  return respond(request, env);
}
