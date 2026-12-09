// `npm run dev`: starts the API server and the Vite dev server together
import { createServer } from "vite";
import { loadEnv, startServer } from "./server/index.js";

loadEnv();
process.env.SUPPORTTOWN_DEV = "1";
await startServer({ port: 3000 });

const vite = await createServer();
await vite.listen();
vite.printUrls();
