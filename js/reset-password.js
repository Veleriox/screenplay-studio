import "./theme.js";
import { resetPassword } from "./auth.js";
import { formatError, setBusy } from "./utils.js";

const form = document.querySelector("#reset-form");
const errorElement = document.querySelector("#auth-error");
const successElement = document.querySelector("#auth-success");
const button = document.querySelector("#reset-button");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorElement.textContent = "";
  successElement.textContent = "";
  const email = form.elements.email.value.trim();
  if (!email) {
    errorElement.textContent = "Enter your email address.";
    return;
  }
  setBusy(button, true, "Sending...");
  try {
    await resetPassword(email);
    successElement.textContent = "Password reset email sent.";
  } catch (error) {
    errorElement.textContent = formatError(error);
  } finally {
    setBusy(button, false, "Send reset email");
  }
});
