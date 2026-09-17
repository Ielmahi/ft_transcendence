import { useEffect, useState } from "react";

/* Walking skeleton. Proves the SPA builds and reaches the API through nginx.
   Replace with the real app. */

export function App() {
  const [api, setApi] = useState<"checking" | "up" | "down">("checking");

  useEffect(() => {
    fetch("/api/v1/ping")
      .then(r => setApi(r.ok ? "up" : "down"))
      .catch(() => setApi("down"));
  }, []);

  return (
    <main className="p-10 font-sans text-ink">
      <h1 className="text-2xl font-semibold text-brand-600">M3allem.ma</h1>
      <p>Ménage - skeleton running.</p>
      <ul>
        <li>API: <b>{api}</b></li>
      </ul>
    </main>
  );
}
