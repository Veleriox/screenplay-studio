import "./theme.js";
import { createAccount } from "./auth.js";
import { redirectAuthenticatedUsers } from "./auth-guard.js";
import { formatError, setBusy } from "./utils.js";

const form = document.querySelector("#signup-form");
const errorElement = document.querySelector("#auth-error");
const button = document.querySelector("#signup-button");

redirectAuthenticatedUsers();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorElement.textContent = "";
  const displayName = form.elements.displayName.value.trim();
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  if (!displayName || !email || !password) {
    errorElement.textContent = "Complete every field.";
    return;
  }
  if (password.length < 6) {
    errorElement.textContent = "Use a password with at least 6 characters.";
    return;
  }
  setBusy(button, true, "Creating account...");
  try {
    await createAccount(displayName, email, password);
    window.location.href = "./projects.html";
  } catch (error) {
    errorElement.textContent = formatError(error);
  } finally {
    setBusy(button, false, "Create account");
  }
});
