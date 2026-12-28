/* Connects the card editor to the game: saved cards, maker reviews, live photos and uploads.
   A photo is kept on a card as "game:<image id>" or "upload:<Cloudinary id>", and its address is looked up when it's needed. */
const AGGAME = (() => {
  const API = '/api/admin/';
  async function call(path, { method = 'GET', body, keepalive } = {}) {
    const form = body instanceof FormData;
    const response = await fetch(API + path, {
      method,
      keepalive,
      headers: body && !form ? { 'Content-Type': 'application/json' } : undefined,
      body: form || !body ? body : JSON.stringify(body),
    });
    if (response.ok) return response.status === 204 ? null : response.json();
    const { error } = await response.json().catch(() => ({}));
    throw Object.assign(new Error(error || `the server answered ${response.status}`), { status: response.status });
  }

  const toServer = { ok: 'approved', edit: 'edited', fix: 'needs_changes' };
  const fromServer = Object.fromEntries(Object.entries(toServer).map(([short, long]) => [long, short]));
  // The database reorders keys, so settings are written out again in the editor's own order before anything compares them
  const canonical = settings => JSON.stringify(AGS.pack(AGS.unpack(settings)));

  return {
    async cards() {
      const { cards } = await call('cards');
      return cards.map(c => ({ id: c.id, name: c.name, json: canonical(c.settings), at: Date.parse(c.updatedAt) }));
    },
    // Saves over a card, or adds it when it's new or was deleted somewhere else
    async saveCard({ id, name, json }) {
      const body = { name, settings: JSON.parse(json) };
      if (id) {
        try { return await call('cards/' + encodeURIComponent(id), { method: 'PUT', body }); } catch (e) { if (e.status !== 404) throw e; }
      }
      return call('cards', { method: 'POST', body });
    },
    deleteCard: id => call('cards/' + encodeURIComponent(id), { method: 'DELETE' }),

    async reviews() {
      const { reviews } = await call('card-reviews');
      return reviews.map(r => ({ m: r.make, e: r.edition, s: fromServer[r.status], json: canonical(r.settings), note: r.note, at: Date.parse(r.updatedAt) }));
    },
    saveReview: ({ m, e, s, json, note }, keepalive) => call('card-reviews', { method: 'PUT', keepalive, body: { make: m, edition: e, status: toServer[s], settings: JSON.parse(json), note } }),
    deleteReview: ({ m, e }, keepalive) => call('card-reviews', { method: 'DELETE', keepalive, body: { make: m, edition: e } }),

    photos: (q, page) => call('card-photos?' + new URLSearchParams({ q, page })),
    // The picture itself, not its address, so exports can draw it: a canvas can't be saved once it holds a picture from another site
    async picture(source) {
      const { url } = await call('card-photos/url?' + new URLSearchParams({ source }));
      const response = await fetch(url);
      if (!response.ok) throw new Error('the photo didn’t load');
      return response.blob();
    },
    async upload(blob) {
      const body = new FormData();
      body.append('file', blob, 'photo');
      return 'upload:' + (await call('card-photos', { method: 'POST', body })).publicId;
    },
  };
})();
