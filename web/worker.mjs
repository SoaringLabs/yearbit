import { REPORT_YEAR } from './files.mjs';
import { scan } from './scan.mjs';
// Scanning is sequential, so at most one file can need a new handle at a time.
function request(message) {
  return new Promise((resolve) => {
    self.addEventListener('message', (e) => resolve(e.data), { once: true });
    postMessage(message);
  });
}
self.addEventListener(
  'message',
  async ({ data }) => {
    try {
      const recap = await scan(data.records, REPORT_YEAR, (progress) => postMessage({ progress }), {
        reopen: (index) => request({ reopen: index }),
        repair: (indices, kind, read) => request({ repair: { indices, kind, read } }),
      });
      postMessage({ recap });
    } catch (error) {
      postMessage({
        error: ['empty', 'unreadable'].includes(error.message) ? error.message : 'failed',
      });
    }
  },
  { once: true },
);
