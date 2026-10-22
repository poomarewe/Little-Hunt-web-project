import express from 'express';
import { app as runtimeApp } from './runtime.js';
// Conventional Express entrypoint used by Vercel's framework detector.
const app = express();
app.use(runtimeApp);
export default app;
