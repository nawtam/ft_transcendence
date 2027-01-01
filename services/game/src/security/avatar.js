/** Checks an uploaded avatar. Never trust the browser: the file may not come from our page. */
const MAX_AVATAR_BYTES = 40 * 1024;
const AVATAR_SIZE = 256;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Reads width and height from a JPEG header, or returns null if the file is malformed. */
function jpegSize(bytes) {
  let at = 2;
  while (at + 9 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    // SOF0 to SOF2 are the blocks that hold the dimensions.
    if (marker >= 0xc0 && marker <= 0xc2) return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

/** Decodes a base64 JPEG. Returns its bytes, or null if it is not a valid avatar. */
function decodeAvatar(value) {
  if (typeof value !== 'string' || value.length > MAX_AVATAR_BYTES * 1.4 || !BASE64.test(value)) return null;
  const bytes = Buffer.from(value, 'base64');
  if (bytes.length > MAX_AVATAR_BYTES) return null;
  // A JPEG always starts with FF D8 FF; the file name proves nothing.
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  const size = jpegSize(bytes);
  // A tiny file can announce a huge image that would freeze other players' browsers.
  return size && size.width === AVATAR_SIZE && size.height === AVATAR_SIZE ? bytes : null;
}

module.exports = { decodeAvatar, MAX_AVATAR_BYTES };
