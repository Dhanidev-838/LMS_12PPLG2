"use client";

import { useParams } from "next/navigation";
import ClassPerformancePage from "@/components/ClassPerformancePage";

export default function AdminClassPerformancePage() {
  const params = useParams();
  const classId = params.id as string;
  return <ClassPerformancePage classId={classId} backHref={`/admin/kelas/${encodeURIComponent(classId)}`} />;
}
