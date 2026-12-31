import { useState } from 'react';
import { Award, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Organization, Student } from '../types';
import { api } from '../api';
import { formatReadableDate, validateStudentForm, type StudentFormValues } from '../utils/certificateLogic';

interface StudentsViewProps {
  students: Student[];
  organization: Organization | null;
  onRefresh: () => Promise<void>;
  onGenerateForStudent: (student: Student) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const emptyStudent = (orgName: string): StudentFormValues => ({
  studentCode: '',
  fullName: '',
  email: '',
  courseName: '',
  eventName: '',
  organizationName: orgName,
  completionDate: new Date().toISOString().slice(0, 10),
});

export function StudentsView({
  students,
  organization,
  onRefresh,
  onGenerateForStudent,
  onNotify,
}: StudentsViewProps) {
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentFormValues>(emptyStudent(organization?.name || 'Meridian Institute of Technology'));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = students.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.studentCode.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.courseName.toLowerCase().includes(q)
    );
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyStudent(organization?.name || 'Meridian Institute of Technology'));
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (student: Student) => {
    setEditing(student);
    setForm({
      studentCode: student.studentCode,
      fullName: student.fullName,
      email: student.email,
      courseName: student.courseName,
      eventName: student.eventName,
      organizationName: student.organizationName,
      completionDate: student.completionDate,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const fieldErrors = validateStudentForm(form);
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      if (editing) {
        await api.updateStudent(editing.id, form);
        onNotify(`Updated student record for ${form.fullName}.`);
      } else {
        await api.createStudent(form);
        onNotify(`Added student ${form.fullName}.`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save student record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteStudent(deleteTarget.id);
      onNotify(`Removed ${deleteTarget.fullName} from student records.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete student.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="glass-surface flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:px-5">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search students"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, ID, email, or course..."
            className="glass-input w-full rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-900"
          />
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="btn-liquid-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Student
        </button>
      </div>

      {/* Students Table */}
      <div className="glass-surface overflow-hidden rounded-3xl p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="font-mono-data text-slate-800">{filtered.length}</strong> of{' '}
            <strong className="font-mono-data text-slate-800">{students.length}</strong> student records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 text-xs font-semibold text-slate-500">
                <th className="pb-3 pr-4">Student</th>
                <th className="pb-3 pr-4">Student ID</th>
                <th className="pb-3 pr-4">Course & Event</th>
                <th className="pb-3 pr-4">Completed</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50">
              {filtered.map((student) => (
                <tr key={student.id} className="transition-colors hover:bg-white/55">
                  <td className="py-3.5 pr-4">
                    <p className="font-semibold text-slate-900">{student.fullName}</p>
                    <p className="text-xs text-slate-500">{student.email}</p>
                  </td>
                  <td className="font-mono-data py-3.5 pr-4 text-xs text-indigo-700">
                    {student.studentCode}
                  </td>
                  <td className="py-3.5 pr-4">
                    <p className="text-slate-800">{student.courseName}</p>
                    {student.eventName && (
                      <p className="text-xs text-slate-500">{student.eventName}</p>
                    )}
                  </td>
                  <td className="font-mono-data py-3.5 pr-4 text-xs text-slate-600">
                    {formatReadableDate(student.completionDate)}
                  </td>
                  <td className="py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onGenerateForStudent(student)}
                        className="btn-liquid-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        Issue
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${student.fullName}`}
                        onClick={() => openEdit(student)}
                        className="btn-liquid-secondary rounded-lg p-1.5 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${student.fullName}`}
                        onClick={() => setDeleteTarget(student)}
                        className="btn-liquid-secondary rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    {query
                      ? 'No students matched your search.'
                      : 'No student records yet. Click Add Student to register your first recipient.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit student record' : 'Add student record'}
          onClick={() => setModalOpen(false)}
        >
          <div
            className="glass-strong w-full max-w-xl rounded-3xl p-6 fade-slide-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Student Details' : 'Add New Student'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="btn-liquid-secondary rounded-xl p-2 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="st-name" className="mb-1 block text-xs font-semibold text-slate-700">
                    Student Full Name
                  </label>
                  <input
                    id="st-name"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Maya Patel"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                  />
                  {errors.fullName && <p className="mt-1 text-xs text-rose-600">{errors.fullName}</p>}
                </div>

                <div>
                  <label htmlFor="st-code" className="mb-1 block text-xs font-semibold text-slate-700">
                    Student ID
                  </label>
                  <input
                    id="st-code"
                    type="text"
                    value={form.studentCode}
                    onChange={(e) => setForm({ ...form, studentCode: e.target.value })}
                    placeholder="MIT-2026-111"
                    className="glass-input font-mono-data w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                  />
                  {errors.studentCode && <p className="mt-1 text-xs text-rose-600">{errors.studentCode}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="st-email" className="mb-1 block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="st-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="maya.patel@meridian.edu"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                  />
                  {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
                </div>

                <div>
                  <label htmlFor="st-date" className="mb-1 block text-xs font-semibold text-slate-700">
                    Completion Date
                  </label>
                  <input
                    id="st-date"
                    type="date"
                    value={form.completionDate}
                    onChange={(e) => setForm({ ...form, completionDate: e.target.value })}
                    className="glass-input font-mono-data w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                  />
                  {errors.completionDate && <p className="mt-1 text-xs text-rose-600">{errors.completionDate}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="st-course" className="mb-1 block text-xs font-semibold text-slate-700">
                    Course / Program Name
                  </label>
                  <input
                    id="st-course"
                    type="text"
                    value={form.courseName}
                    onChange={(e) => setForm({ ...form, courseName: e.target.value })}
                    placeholder="Cloud Architecture"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                  />
                  {errors.courseName && <p className="mt-1 text-xs text-rose-600">{errors.courseName}</p>}
                </div>

                <div>
                  <label htmlFor="st-event" className="mb-1 block text-xs font-semibold text-slate-700">
                    Event Name (optional)
                  </label>
                  <input
                    id="st-event"
                    type="text"
                    value={form.eventName}
                    onChange={(e) => setForm({ ...form, eventName: e.target.value })}
                    placeholder="Annual Tech Symposium"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="st-org" className="mb-1 block text-xs font-semibold text-slate-700">
                  Organization Name
                </label>
                <input
                  id="st-org"
                  type="text"
                  value={form.organizationName}
                  onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                />
                {errors.organizationName && <p className="mt-1 text-xs text-rose-600">{errors.organizationName}</p>}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-liquid-secondary rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-liquid-primary rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm student deletion"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="glass-strong w-full max-w-md rounded-3xl p-6 fade-slide-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-slate-900">Delete Student Record?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Remove <strong>{deleteTarget.fullName}</strong> ({deleteTarget.studentCode}) from the roster? Previously issued PDF certificates will remain safely archived.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-liquid-secondary rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Student'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
