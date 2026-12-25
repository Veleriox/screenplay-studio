import "./theme.js";
import { login } from "./auth.js";
import { redirectAuthenticatedUsers } from "./auth-guard.js";
import { formatError, setBusy } from "./utils.js";

const form = document.querySelector("#login-form");
const errorElement = document.querySelector("#auth-error");
const button = document.querySelector("#login-button");

redirectAuthenticatedUsers();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorElement.textContent = "";
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  if (!email || !password) {
    errorElement.textContent = "Enter your email and password.";
    return;
  }
  setBusy(button, true, "Logging in...");
  try {
    await login(email, password);
    window.location.href = "./projects.html";
  } catch (error) {
    errorElement.textContent = formatError(error);
  } finally {
    setBusy(button, false, "Log in");
  }
});
