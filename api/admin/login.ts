import { handleLogin } from '../_lib/handlers.js';

export default {
  async fetch(request: Request): Promise<Response> {
    return handleLogin(request);
  },
};
