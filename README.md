# Zayrah

This is a NextJS starter in Firebase Studio.

To get started, take a look at `src/app/(app)/dashboard/page.tsx`.

## Firebase Setup

This application uses Firebase for authentication and database storage (Firestore).

**1. Firebase Project Setup:**

1.  **Go to the Firebase Console:** [https://console.firebase.google.com/](https://console.firebase.google.com/)
2.  **Create a Project:** Click "Add project", give it a name (e.g., "Zayrah Finance"), and follow the steps. You can disable Google Analytics for now if you don't need it.
3.  **Register a Web App:**
    *   Once the project is ready, click the Web icon (`</>`) on the project overview page.
    *   Give your app a nickname (e.g., "Zayrah Web App").
    *   **Important:** Skip the "Add Firebase SDK" step (we're doing it manually). Click "Continue to console".
4.  **Get Configuration:**
    *   Go to Project Settings (click the gear icon ⚙️ next to "Project Overview").
    *   Scroll down to the "Your apps" section.
    *   Find the "Firebase SDK snippet" section and select the "Config" option.
    *   You'll see an object like `firebaseConfig = { apiKey: "...", authDomain: "...", ... }`. Copy these values.
5.  **Enable Firestore:**
    *   In the left menu, go to "Build" > "Firestore Database".
    *   Click "Create database".
    *   Choose "Start in **production mode**".
    *   Select a location for your database.
    *   Click "Enable".
6.  **Enable Authentication:**
    *   In the left menu, go to "Build" > "Authentication".
    *   Click "Get started".
    *   Go to the "Sign-in method" tab.
    *   Enable the providers you want (e.g., "Email/Password", "Google"). Follow the on-screen instructions for each.

**2. Environment Variables:**

1.  **Create a `.env.local` file:** In the root directory of your project, create a file named `.env.local`.
2.  **Add Firebase Config:** Paste the configuration values you copied from the Firebase console into this file, adding `NEXT_PUBLIC_` prefix to each key:

    ```bash
    # .env.local
    NEXT_PUBLIC_FIREBASE_API_KEY=YOUR_API_KEY
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=YOUR_AUTH_DOMAIN
    NEXT_PUBLIC_FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=YOUR_STORAGE_BUCKET
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=YOUR_MESSAGING_SENDER_ID
    NEXT_PUBLIC_FIREBASE_APP_ID=YOUR_APP_ID
    # NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=YOUR_MEASUREMENT_ID # Optional

    # Add Google GenAI API Key if you haven't already
    GOOGLE_GENAI_API_KEY=YOUR_GOOGLE_GENAI_API_KEY
    ```

3.  **Restart Your Dev Server:** Stop your `npm run dev` process (Ctrl+C) and restart it (`npm run dev`) to load the new environment variables.
