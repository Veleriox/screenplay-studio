import "./theme.js";
import { observeAuth } from "./auth.js";

const message = document.querySelector("#entry-message");
const retry = document.querySelector("#entry-retry");

observeAuth(
  (user) => {
    window.location.replace(user ? "./projects.html" : "./login.html");
  },
  () => {
    message.textContent = "Could not check your sign-in. Check your connection and try again.";
    retry.hidden = false;
  }
);

retry.addEventListener("click", () => window.location.reload());
