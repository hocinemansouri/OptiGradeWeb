import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { triggerFileDownload } from '../core/exporters';
import {
  ParsedRosterPreview,
  parseRosterSpreadsheetBuffer,
  renderRosterTemplateCsvString,
  renderRosterTemplateXlsxBlob,
} from '../core/spreadsheetCodec';
import { useOptiGrade } from '../data/OptiGradeContext';
import { RosterStudent, SchoolClass, newId } from '../types/models';
import { ConfirmDialog, EmptyState, ModalShell } from '../components/Common';

export const ClassesScreen: React.FC = () => {
  const {
    classes,
    students,
    strings,
    prefs,
    saveClass,
    deleteClass,
    saveStudent,
    deleteStudent,
    importRosterEntries,
    selectClass,
    setActiveTab,
    setStatusMessage,
  } = useOptiGrade();

  const [query, setQuery] = useState('');
  const [expandedClassId, setExpandedClassId] = useState<string | null>(null);

  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [confirmDeleteClass, setConfirmDeleteClass] = useState<SchoolClass | null>(null);

  const [editingStudent, setEditingStudent] = useState<RosterStudent | null>(null);
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState<RosterStudent | null>(null);

  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<ParsedRosterPreview | null>(null);
  const [fallbackClass, setFallbackClass] = useState('Class A');

  const rosterFileRef = useRef<HTMLInputElement | null>(null);

  const filteredClasses = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter((c) => {
      if (
        c.name.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.academicYear.toLowerCase().includes(q)
      ) {
        return true;
      }
      return students.some(
        (s) =>
          s.classId === c.id &&
          (s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q))
      );
    });
  }, [classes, students, query]);

  const handleImportFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseRosterSpreadsheetBuffer(buf, fallbackClass);
      setImportPreview(parsed);
    } catch (e) {
      setStatusMessage(
        e instanceof Error
          ? e.message
          : prefs.isArabic
          ? 'فشل استيراد ملف القائمة'
          : 'Failed to import roster file'
      );
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={rosterFileRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleImportFile(f);
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            {strings.classesHeading}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {strings.classesSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setTemplateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>{strings.exportRosterTemplateBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => rosterFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Upload className="w-4 h-4 text-teal-600" />
            <span>{strings.importRosterBtn}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setEditingClass({
                id: '',
                name: '',
                subject: prefs.defaultSubject,
                academicYear: '',
                studentCount: 0,
                createdAtMillis: 0,
                updatedAtMillis: 0,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>{strings.addClassBtn}</span>
          </button>
        </div>
      </div>

      {classes.length > 0 && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={strings.searchClassesPlaceholder}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ps-10 pe-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
          />
        </div>
      )}

      {classes.length === 0 ? (
        <EmptyState
          icon={<Users className="w-7 h-7" />}
          title={strings.noClassesTitle}
          subtitle={strings.noClassesSubtitle}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => rosterFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-800 dark:text-slate-100"
              >
                <Upload className="w-4 h-4 text-teal-600" />
                <span>{strings.importRosterBtn}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setEditingClass({
                    id: '',
                    name: '',
                    subject: prefs.defaultSubject,
                    academicYear: '',
                    studentCount: 0,
                    createdAtMillis: 0,
                    updatedAtMillis: 0,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>{strings.addClassBtn}</span>
              </button>
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredClasses.map((cls) => {
            const classStudents = students.filter((s) => s.classId === cls.id);
            const q = query.trim().toLowerCase();
            const matchingStudents = q
              ? classStudents.filter(
                  (s) =>
                    s.fullName.toLowerCase().includes(q) ||
                    s.studentCode.toLowerCase().includes(q) ||
                    cls.name.toLowerCase().includes(q)
                )
              : classStudents;
            const expanded = expandedClassId === cls.id || Boolean(q && matchingStudents.length > 0);

            return (
              <div
                key={cls.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs"
              >
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedClassId((id) => (id === cls.id ? null : cls.id))}
                    className="flex items-center gap-3 text-start flex-1 min-w-0"
                  >
                    <div className="w-10 h-10 rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 font-bold">
                      {cls.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                          {cls.name}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-xs font-semibold">
                          {strings.studentsCountFormat(classStudents.length)}
                        </span>
                      </div>
                      {(cls.subject || cls.academicYear) && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {[cls.subject, cls.academicYear].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </div>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        selectClass(cls.id);
                        setActiveTab('scan');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{strings.scanClassBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setEditingStudent({
                          id: '',
                          classId: cls.id,
                          className: cls.name,
                          fullName: '',
                          studentCode: '',
                          notes: '',
                          createdAtMillis: 0,
                          updatedAtMillis: 0,
                        })
                      }
                      title={strings.addStudentBtn}
                      className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingClass(cls)}
                      title={strings.editClassTitle}
                      className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteClass(cls)}
                      title={strings.delete}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 sm:p-4">
                    {matchingStudents.length === 0 ? (
                      <div className="text-center py-4 text-xs text-slate-500 dark:text-slate-400">
                        {strings.noStudentsInClass}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {matchingStudents.map((st) => (
                          <div
                            key={st.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {st.fullName}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                                {[st.studentCode, st.notes].filter(Boolean).join(' • ') || '—'}
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingStudent(st)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteStudent(st)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Class Add / Edit Modal */}
      {editingClass && (
        <ModalShell
          open
          onClose={() => setEditingClass(null)}
          title={editingClass.id ? strings.editClassTitle : strings.addClassBtn}
          maxWidth="max-w-md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingClass(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {strings.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editingClass.name.trim()) return;
                  await saveClass(editingClass);
                  setEditingClass(null);
                }}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                {strings.saveActionBtn}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.classNameLabel}
              </label>
              <input
                type="text"
                value={editingClass.name}
                onChange={(e) =>
                  setEditingClass((c) => (c ? { ...c, name: e.target.value } : c))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.classSubjectLabel}
              </label>
              <input
                type="text"
                value={editingClass.subject}
                onChange={(e) =>
                  setEditingClass((c) => (c ? { ...c, subject: e.target.value } : c))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.academicYearLabel}
              </label>
              <input
                type="text"
                value={editingClass.academicYear}
                onChange={(e) =>
                  setEditingClass((c) => (c ? { ...c, academicYear: e.target.value } : c))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </ModalShell>
      )}

      {/* Student Add / Edit Modal */}
      {editingStudent && (
        <ModalShell
          open
          onClose={() => setEditingStudent(null)}
          title={editingStudent.id ? strings.editStudentTitle : strings.addStudentBtn}
          maxWidth="max-w-md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {strings.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editingStudent.fullName.trim()) return;
                  await saveStudent({
                    ...editingStudent,
                    id: editingStudent.id || newId(),
                  });
                  setEditingStudent(null);
                }}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                {strings.saveActionBtn}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.studentFullNameLabel}
              </label>
              <input
                type="text"
                value={editingStudent.fullName}
                onChange={(e) =>
                  setEditingStudent((s) => (s ? { ...s, fullName: e.target.value } : s))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.studentIdLabel}
              </label>
              <input
                type="text"
                value={editingStudent.studentCode}
                onChange={(e) =>
                  setEditingStudent((s) => (s ? { ...s, studentCode: e.target.value } : s))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {strings.studentNotesLabel}
              </label>
              <input
                type="text"
                value={editingStudent.notes}
                onChange={(e) =>
                  setEditingStudent((s) => (s ? { ...s, notes: e.target.value } : s))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </ModalShell>
      )}

      {/* Roster Excel Template Modal */}
      <ModalShell
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        title={strings.rosterTemplateDialogTitle}
        subtitle={strings.rosterTemplateHelper}
        maxWidth="max-w-md"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              const blob = renderRosterTemplateXlsxBlob();
              triggerFileDownload(
                blob,
                'optigrade_roster_template.xlsx',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              );
              setTemplateModalOpen(false);
            }}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            <span>{strings.saveXlsxBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const csv = renderRosterTemplateCsvString();
              triggerFileDownload(csv, 'optigrade_roster_template.csv', 'text/csv;charset=utf-8');
              setTemplateModalOpen(false);
            }}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            <span>{strings.saveCsvTemplateBtn}</span>
          </button>
        </div>
      </ModalShell>

      {/* Roster Import Preview Modal */}
      {importPreview && (
        <ModalShell
          open
          onClose={() => setImportPreview(null)}
          title={strings.rosterImportPreviewTitle}
          subtitle={strings.rosterPreviewSummary(
            importPreview.entries.length,
            importPreview.detectedClassNames.length
          )}
          maxWidth="max-w-md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {strings.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await importRosterEntries(importPreview.entries, fallbackClass);
                  setImportPreview(null);
                }}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                {strings.confirmImportBtn}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            {!importPreview.hasExplicitClassColumn && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {strings.fallbackClassPrompt}
                </label>
                <input
                  type="text"
                  value={fallbackClass}
                  onChange={(e) => setFallbackClass(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
              {importPreview.entries.slice(0, 25).map((e) => (
                <div key={e.id} className="px-3 py-2 text-xs flex justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {e.fullName}
                  </span>
                  <span className="text-slate-500 shrink-0">
                    {e.className} {e.studentCode ? `• ${e.studentCode}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ModalShell>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteClass)}
        title={strings.deleteClassTitle}
        body={confirmDeleteClass ? confirmDeleteClass.name : ''}
        confirmLabel={strings.delete}
        cancelLabel={strings.cancel}
        destructive
        onCancel={() => setConfirmDeleteClass(null)}
        onConfirm={async () => {
          if (confirmDeleteClass) {
            await deleteClass(confirmDeleteClass.id);
            setConfirmDeleteClass(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteStudent)}
        title={strings.deleteStudentTitle}
        body={confirmDeleteStudent ? confirmDeleteStudent.fullName : ''}
        confirmLabel={strings.delete}
        cancelLabel={strings.cancel}
        destructive
        onCancel={() => setConfirmDeleteStudent(null)}
        onConfirm={async () => {
          if (confirmDeleteStudent) {
            await deleteStudent(confirmDeleteStudent.id, confirmDeleteStudent.classId);
            setConfirmDeleteStudent(null);
          }
        }}
      />
    </div>
  );
};
