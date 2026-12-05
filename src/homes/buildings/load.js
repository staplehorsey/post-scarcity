// Load building modules one at a time, so that one broken file does not take the others down with it.
// loadBuildings(ids, importer) -> { buildings, broken: [{ id, error, stack }] }. `importer(id)` returns the module (default: import('./<id>.js')).
export async function loadBuildings(ids, importer = (id) => import(`./${id}.js`)) {
  const buildings = [], broken = [];
  for (const id of ids) {
    try {
      const mod = await importer(id);
      if (!mod || !mod.default || !mod.default.id) throw new Error('the module has no default export built with building({...})');
      buildings.push(mod.default);
    } catch (err) {
      broken.push({ id, error: String((err && err.message) || err), stack: (err && err.stack) || '' });
    }
  }
  return { buildings, broken };
}
