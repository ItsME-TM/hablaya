import Link from "next/link";
import { MapClient } from "@/components/MapClient";

/** "Map it first": the big picture of Spanish before the details. Static: no user data. */
export default function SpanishMapPage() {
  return (
    <div>
      <Link href="/learn" className="text-sm text-muted">
        ← Learn
      </Link>
      <h1 className="mt-3 text-2xl font-bold">🗺️ The map of Spanish</h1>
      <p className="mt-1 text-muted">
        The skeleton everything else hangs on. Read it once, then try redrawing it from memory every month.
      </p>
      <MapClient />
    </div>
  );
}
