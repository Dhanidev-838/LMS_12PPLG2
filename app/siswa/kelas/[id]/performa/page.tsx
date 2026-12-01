"use client";

import { useParams } from "next/navigation";
import ClassPerformancePage from "@/components/ClassPerformancePage";

export default function SiswaClassPerformancePage() {
  const params = useParams();
  const classId = params.id as string;
  return <ClassPerformancePage classId={classId} backHref={`/siswa/kelas/${encodeURIComponent(classId)}`} />;
}
