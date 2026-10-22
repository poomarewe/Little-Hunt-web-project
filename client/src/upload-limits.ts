/// <reference types="vite/client" />
export const imageLimitMB = Number(import.meta.env.VITE_UPLOAD_LIMIT_MB || 5);
export const imageLimitBytes = imageLimitMB * 1024 * 1024;
