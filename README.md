# Veleriox Screenplay Studio

Veleriox is a static, browser-based screenplay writing application using Firebase Authentication and Cloud Firestore.

## Run locally

Serve the project through a local HTTP server because ES modules and Firebase require HTTP origins:

```powershell
cd "D:\Projects\Veleriox Screenplay Studio"
python -m http.server 4173
```

Open `http://localhost:4173/login.html`.

## Firebase setup

1. Enable Email/Password authentication in Firebase Console.
2. Create a Cloud Firestore database.
3. Deploy `firestore.rules` as the Firestore security rules.
4. Use a production domain for the configured Firebase web app.
5. Configure Firebase App Check for production after registering the deployment domain.

Do not use Firebase Admin credentials or service-account keys in this project.

## Phase testing

1. Start the local server and test account creation, login, logout, and password reset.
2. Create a screenplay and confirm project details, scene editing, block insertion, and autosave in Firestore.
3. Confirm scene reordering, undo/redo, find/replace, character rename, and title-page settings.
4. Use **Export** to print/save PDF, download Fountain, or download plain text.
5. Import a valid `.fountain` file only after confirming replacement is intended.
6. Test offline status and network recovery; unsaved changes trigger a browser refresh warning.

Deploy `firestore.rules` before writing real projects.
