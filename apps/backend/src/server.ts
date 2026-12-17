import { app } from "./index.ts";

const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port, (error) => {
  if (error) throw error;
  console.log(`API http://localhost:${port}/api/health`);
});

// Docker mengirim SIGTERM saat container dihentikan.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
