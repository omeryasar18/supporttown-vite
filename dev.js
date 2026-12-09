// `npm run dev`: starts the API server and the Vite dev server together
import { createServer } from "vite";
import { startServer } from "./server/index.js";

await startServer({ port: 3000 });

const vite = await createServer();
await vite.listen();
vite.printUrls();
