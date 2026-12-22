import {database} from './database';
// Stands in for the "cloudflare:workers" module that the shared route handlers import.
export const env:{DB:unknown;SITE_URL:string;API_ORIGIN:string;ALLOWED_ORIGINS:string;ADMIN_PASSWORD:string;SESSION_SECRET:string}={
 DB:database,
 SITE_URL:'https://alekryker.github.io/Estateroiet',
 API_ORIGIN:process.env.URL||'',
 ALLOWED_ORIGINS:'https://alekryker.github.io',
 ADMIN_PASSWORD:process.env.ADMIN_PASSWORD||'',
 SESSION_SECRET:'', // Loaded from the database by server.ts.
};
