import { observeAuth } from "./auth.js";

export function requireAuth() {
  return new Promise((resolve) => {
    const unsubscribe = observeAuth((user) => {
      unsubscribe?.();
      if (!user) {
        window.location.replace("./login.html");
        return;
      }
      resolve(user);
    });
  });
}

export function redirectAuthenticatedUsers() {
  return new Promise((resolve) => {
    const unsubscribe = observeAuth((user) => {
      unsubscribe?.();
      if (user) {
        window.location.replace("./projects.html");
        return;
      }
      resolve();
    });
  });
}
