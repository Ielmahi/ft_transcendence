/* Real backend or fake data, for the whole app.

   VITE_USE_FAKE_API=true (in frontend/.env.local) brings back the in-browser
   fakes: every screen works with no backend running, with the two demo
   accounts. Anything else, or nothing at all (the Docker build), talks to the
   real API.

   While the modules are being wired one by one, a module that isn't wired yet
   still uses its fake whatever this says (see each lib/api file). */

export const USE_FAKE_API = import.meta.env.VITE_USE_FAKE_API === "true";
