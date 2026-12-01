export const IS_TAURI = import.meta.env.MODE === 'tauri';
export const API_ORIGIN = 'http://10.74.106.77:3000';
export const MEDIA_ORIGIN = 'http://10.74.106.77:9000';
export const MEDIA_BASE = IS_TAURI
  ? `${MEDIA_ORIGIN}/construction-assets`
  : '/construction-assets';