"use client";

import { useParams } from "next/navigation";
import ClassPerformancePage from "@/components/ClassPerformancePage";

export default function KepsekClassPerformancePage() {
  const params = useParams();
  const classId = params.id as string;
  return <ClassPerformancePage classId={classId} backHref={`/kepsek/kelas/${encodeURIComponent(classId)}`} />;
}
