import { handleSession } from '../_lib/handlers.js';

export default {
  async fetch(request: Request): Promise<Response> {
    return handleSession(request);
  },
};
