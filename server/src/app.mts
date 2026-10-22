import express from 'express';
import { app as runtimeApp } from './runtime.js';
// The explicit module extension keeps Vercel's entrypoint in ESM format.
const app = express();
app.use(runtimeApp);
export default app;
