import template from './index.html';
import { handlePage } from './render.mjs';

// Static assets are served first. Only page routes and misses reach this handler.
export default {
  fetch(request) {
    return handlePage(request, template);
  },
};
