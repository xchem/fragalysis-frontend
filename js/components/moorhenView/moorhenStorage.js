export const createMemoryStorage = () => {
  const items = new Map();
  return {
    clear: async () => items.clear(),
    getItem: async key => (items.has(key) ? items.get(key) : null),
    keys: async () => Array.from(items.keys()),
    removeItem: async key => items.delete(key),
    setItem: async (key, value) => {
      items.set(key, value);
      return value;
    }
  };
};
