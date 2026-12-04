export const wallpaperIdPattern = /^[a-z0-9-]{2,80}$/;
export const wallpaperPath = (id) => '/wallpapers/' + id;
export const wallpaperIdFromPath = (path) => /^\/wallpapers\/([a-z0-9-]{2,80})$/.exec(path)?.[1] ?? null;
export const publicDescription = (value) => String(value ?? '').replace(/^\[(Anime|Cars|Landscape)\]\s*/i, '').trim();
