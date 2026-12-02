export const STORE_DATA_CHANGED_EVENT = 'wm-imports:store-data-changed';

export function notifyStoreDataChanged() {
  window.dispatchEvent(new Event(STORE_DATA_CHANGED_EVENT));
}

export function subscribeToStoreDataChanged(listener) {
  window.addEventListener(STORE_DATA_CHANGED_EVENT, listener);
  return () => {
    window.removeEventListener(STORE_DATA_CHANGED_EVENT, listener);
  };
}
