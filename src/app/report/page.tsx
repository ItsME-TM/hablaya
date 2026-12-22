import Link from "next/link";
import { WeekReport } from "@/components/WeekReport";

/** Weekly report: progress, weakest words and what to practise next. */
export default function ReportPage() {
  return (
    <div>
      <Link href="/" className="text-muted">
        ← Home
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Weekly report</h1>
      <WeekReport />
    </div>
  );
}
