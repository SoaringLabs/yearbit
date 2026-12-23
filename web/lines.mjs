const utf8 = new TextDecoder();
const limit = 32 * 1024 * 1024;
// Inspect a short prefix first so large irrelevant tool outputs and base64 images
// do not have to be materialised as JS strings. Retain only a partial line.
export function lines(accept, info, wanted) {
  let buf = new Uint8Array(4096),
    length = 0,
    skip = false;
  function append(bytes) {
    if (skip) return;
    if (length < 360 && length + bytes.length >= 360) {
      const header = new Uint8Array(360);
      header.set(buf.subarray(0, length));
      header.set(bytes.subarray(0, 360 - length), length);
      if (!wanted(utf8.decode(header))) {
        skip = true;
        return;
      }
    }
    if (length + bytes.length > limit) {
      skip = true;
      info.invalid++;
      return;
    }
    if (length + bytes.length > buf.length) {
      const bigger = new Uint8Array(
        Math.min(limit, Math.max(length + bytes.length, buf.length * 2)),
      );
      bigger.set(buf.subarray(0, length));
      buf = bigger;
    }
    buf.set(bytes, length);
    length += bytes.length;
  }
  function consume(row) {
    if (!row.length) return;
    const head = utf8.decode(row.subarray(0, 360));
    if (!wanted(head)) return;
    try {
      accept(JSON.parse(row.length <= 360 ? head : utf8.decode(row)));
    } catch {
      info.invalid++;
    }
  }
  return {
    push(chunk) {
      let pos = 0;
      while (pos < chunk.length) {
        const nl = chunk.indexOf(10, pos);
        if (nl < 0) {
          append(chunk.subarray(pos));
          break;
        }
        const part = chunk.subarray(pos, nl);
        if (!skip) {
          if (length) {
            append(part);
            if (!skip) consume(buf.subarray(0, length));
          } else if (part.length > limit) {
            if (wanted(utf8.decode(part.subarray(0, 360)))) info.invalid++;
          } else consume(part);
        }
        length = 0;
        skip = false;
        pos = nl + 1;
      }
    },
    finish() {
      if (length && !skip) consume(buf.subarray(0, length));
    },
  };
}
