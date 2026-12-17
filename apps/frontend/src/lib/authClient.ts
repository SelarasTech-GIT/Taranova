import { createAuthClient } from "better-auth/react";
import { API } from "./config";

// Login memakai cookie dari API. `API` kosong berarti API ada di domain yang sama.
export const authClient = createAuthClient({
  baseURL: API || undefined,
  fetchOptions: { credentials: "include" },
});
