/** @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} SiteStorage */

/** @type {SiteStorage} */
const NO_STORAGE = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

/**
 * Reading window.localStorage itself throws a SecurityError when the browser refuses site data, so the read is guarded too.
 * @param {() => SiteStorage} read
 * @returns {SiteStorage}
 */
export function guardedStorage(read) {
  try {
    return read();
  } catch {
    return NO_STORAGE;
  }
}
