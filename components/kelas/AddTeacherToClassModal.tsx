"use client";

import { useEffect, useMemo, useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Select } from "@/components/ui/Input";
import { useLanguage } from "@/lib/i18n";
import { TranslatedOption } from "@/components/TranslateContent";

interface TeacherOption {
  id: string;
  nama: string;
}

interface SubjectOption {
  id: string;
  nama: string;
}

interface TeacherAssignment {
  guruId: string;
  mapelId: string;
}

export default function AddTeacherToClassModal({
  open,
  classId,
  existingAssignments,
  onClose,
  onSuccess,
}: {
  open: boolean;
  classId: string;
  existingAssignments: TeacherAssignment[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { t } = useLanguage();
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [guruId, setGuruId] = useState("");
  const [mapelId, setMapelId] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function loadOptions() {
      setLoading(true);
      setError("");
      try {
        const responses = await Promise.all([fetch("/api/akun?role=GURU"), fetch("/api/mapel")]);
        const payloads = await Promise.all(responses.map((response) => response.json()));
        const failedIndex = responses.findIndex((response) => !response.ok);
        if (failedIndex !== -1) throw new Error(payloads[failedIndex].error ?? "Gagal memuat daftar guru.");
        if (cancelled) return;
        setTeachers(payloads[0].data ?? []);
        setSubjects(payloads[1].data ?? []);
      } catch (cause: unknown) {
        if (!cancelled) setError(cause instanceof Error ? t(cause.message) : t("Gagal memuat daftar guru."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [open, t]);

  const existingKeys = useMemo(
    () => new Set(existingAssignments.map((assignment) => `${assignment.guruId}:${assignment.mapelId}`)),
    [existingAssignments]
  );

  async function handleSubmit() {
    if (!guruId || !mapelId) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/api/kelas/${encodeURIComponent(classId)}/guru`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guruId, mapelId }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Guru gagal ditambahkan.");
      onSuccess();
      onClose();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? t(cause.message) : t("Guru gagal ditambahkan. Coba lagi."));
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setGuruId("");
    setMapelId("");
    setError("");
    onClose();
  }

  return (
    <Modal open={open} onClose={handleClose} title={t("Tambah Guru")}>
      <div className="space-y-4">
        {loading && <p className="text-sm text-muted-foreground">{t("Memuat...")}</p>}
        <Select label={t("Pilih Guru")} placeholder={t("Pilih guru")} value={guruId} onChange={(event) => setGuruId(event.target.value)}>
          {teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>{teacher.nama}</option>
          ))}
        </Select>
        <Select label={t("Mapel")} placeholder={t("Pilih mapel")} value={mapelId} onChange={(event) => setMapelId(event.target.value)}>
          {subjects.map((subject) => (
            <TranslatedOption key={subject.id} value={subject.id} text={subject.nama} />
          ))}
        </Select>
        {guruId && mapelId && existingKeys.has(`${guruId}:${mapelId}`) && (
          <p className="text-sm text-muted-foreground">{t("Guru ini sudah mengajar mapel tersebut di kelas.")}</p>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button
          className="w-full"
          loading={submitting}
          disabled={loading || !guruId || !mapelId || existingKeys.has(`${guruId}:${mapelId}`)}
          onClick={() => void handleSubmit()}
        >
          {t("Tambah Guru")}
        </Button>
      </div>
    </Modal>
  );
}
