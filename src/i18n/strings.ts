import { ArabicNumeralStyle } from '../types/models';

const EASTERN_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function formatArabicNumerals(text: string, style: ArabicNumeralStyle): string {
  if (style !== ArabicNumeralStyle.EASTERN || !text) return text;
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch >= '0' && ch <= '9') {
      const prev = i > 0 ? text[i - 1] : '';
      const next = i + 1 < text.length ? text[i + 1] : '';
      const attachedToLatin =
        (prev >= 'A' && prev <= 'Z') ||
        (prev >= 'a' && prev <= 'z') ||
        (next >= 'A' && next <= 'Z') ||
        (next >= 'a' && next <= 'z');
      const insidePrintf = prev === '%' || (prev === '.' && i >= 2 && text[i - 2] === '%');
      if (!attachedToLatin && !insidePrintf) {
        out += EASTERN_DIGITS[ch.charCodeAt(0) - 48];
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export interface AppStrings {
  isArabic: boolean;
  numeralStyle: ArabicNumeralStyle;
  appTitle: string;
  localBadge: string;
  languageToggleLabel: string;
  navQuizzes: string;
  navClasses: string;
  navScan: string;
  navResults: string;
  navReports: string;
  navHost: string;
  navSettings: string;
  navExamHistory: string;
  hostLive: string;
  hostOff: string;

  quizzesHeading: string;
  quizzesSubtitle: string;
  noQuizzesTitle: string;
  noQuizzesSubtitle: string;
  createQuizTemplate: string;
  newQuizTemplate: string;
  editQuizTemplate: string;
  quizTitleLabel: string;
  subjectLabel: string;
  ptsPerQuestion: string;
  questionsLabel: string;
  choicesLabel: string;
  columnsLabel: string;
  scoringRuleLabel: string;
  defaultTypeForAll: string;
  customTypesInSettings: string;
  answerKeyHeading: string;
  answerKeyHint: string;
  expectedTextKeyPlaceholder: string;
  saveAndGenerateTemplate: string;
  updateTemplate: string;
  saveAndGenerateExam: string;
  updateAndGenerateExam: string;
  cancel: string;
  close: string;
  delete: string;
  deleteQuizTitle: string;
  scanSheets: string;
  pngPdf: string;
  a4ExamPdf: string;
  sheetTemplateTitle: string;
  examDocumentTitle: string;
  exportHelperText: string;
  examDocHelperText: string;
  savePng: string;
  sharePng: string;
  savePdf: string;
  sharePdf: string;
  saveA4Pdf: string;
  shareA4Pdf: string;
  includeOmrPage: string;
  includeAnswerKeyPage: string;
  pageOfFormat: (cur: number, total: number) => string;
  multiAnswerBadge: string;
  mixedTypesBadge: string;
  gradedUnit: string;
  questionsShort: string;
  writtenQuestionsBadge: string;

  questionsModeStepper: string;
  questionsModeQuickKey: string;
  usingSettingsDefaultsHint: string;
  editInSettings: string;
  questionPromptLabel: string;
  questionPromptPlaceholder: string;
  optionTextPlaceholder: string;
  markCorrectHint: string;
  prevQuestion: string;
  nextQuestion: string;
  addQuestionBtn: string;
  questionOfFormat: (cur: number, total: number) => string;

  editTemplateLayout: string;
  templateEditorHeading: string;
  templateEditorSubtitle: string;
  examPagesLabel: string;
  examPagesAuto: string;
  examPagesUnit: string;
  examColumnsLabel: string;
  examColumnUnit: string;
  labelPlacementTitle: string;
  labelPlacementHint: string;
  tapZoneToPlaceHint: string;
  headerSectionLabel: string;
  questionsBodyPreviewLabel: string;
  footerSectionLabel: string;
  hideSelectedLabel: string;
  resetLtrPreset: string;
  rtlArabicPreset: string;
  saveTemplateLayout: string;
  saveAndPreviewA4: string;
  lblSchoolName: string;
  lblExamTitle: string;
  lblSubject: string;
  lblExamTime: string;
  lblTemplateCode: string;
  lblStudentName: string;
  lblStudentId: string;
  lblScoreBox: string;
  lblPageNumber: string;
  hiddenZoneTag: string;
  omrSectionTitle: string;
  omrWidthLabel: string;
  omrPlacementLabel: string;
  omrPosTopRight: string;
  omrPosTopLeft: string;
  omrPosBottomRight: string;
  omrPosBottomLeft: string;
  omrPosOff: string;
  omrStripSizePreview: (wCm: number, hCm: number) => string;

  appearanceSectionTitle: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  toggleThemeDesc: string;

  typeSingleChoice: string;
  typeMultiChoice3: string;
  typeMultiChoice4: string;
  typeYesNo: string;
  typeTextAnswer: string;
  yesLabel: string;
  noLabel: string;
  scoreExactMatch: string;
  scorePartialCredit: string;
  scoreNegativePenalty: string;

  settingsHeading: string;
  settingsSubtitle: string;
  languageSectionTitle: string;
  arabicNumeralsLabel: string;
  numeralWesternLabel: string;
  numeralEasternLabel: string;
  examDefaultsTitle: string;
  examDefaultsSubtitle: string;
  schoolNameLabel: string;
  schoolNamePlaceholder: string;
  defaultSubjectLabel: string;
  defaultSubjectPlaceholder: string;
  examTimeLabel: string;
  examTimePlaceholder: string;
  defaultQuizSettingsTitle: string;
  defaultPointsLabel: string;
  builtInTypesTitle: string;
  customTypesSectionTitle: string;
  customTypesSubtitle: string;
  createCustomType: string;
  editCustomType: string;
  customTypeNameLabel: string;
  optionCountLabel: string;
  optionLabelsField: string;
  selectionRuleLabel: string;
  singleAnswerRule: string;
  multiAnswerRule: string;
  previewLabel: string;
  saveCustomType: string;
  noCustomTypesTitle: string;
  noCustomTypesSubtitle: string;
  deleteCustomTypeTitle: string;

  createQuizFirstTitle: string;
  createQuizFirstSubtitle: string;
  goToQuizzes: string;
  fourCornersLocked: string;
  alignFourCorners: string;
  pointCameraPrompt: string;
  autoLockOn: string;
  manualMode: string;
  gradeNow: string;
  cameraPermissionTitle: string;
  cameraPermissionRationale: string;
  enableCamera: string;
  importPhoto: string;
  testSheetCv: string;
  instantGradeReview: string;
  discard: string;
  verifyLightMarksPrefix: string;
  studentNameRequired: string;
  studentIdLabel: string;
  capturedSheetPhoto: string;
  tapToEnlargeSheet: string;
  showGradingOverlay: string;
  tapBubblesToAdjust: string;
  typeStudentTextAnswer: string;
  saveResultLocally: string;
  writtenAnswerSnapshot: string;
  expectedKeyPrefix: string;
  correctWord: string;
  partialWord: string;
  wrongWord: string;
  blankWord: string;

  studentResultsHeading: string;
  activeQuizFilter: string;
  allQuizzesFilter: string;
  searchResultsPlaceholder: string;
  noResultsTitle: string;
  noResultsSubtitle: string;
  openScanner: string;
  deleteResultTitle: string;
  sheetBreakdown: string;
  viewSheetPicture: string;
  noPhotoAttached: string;
  saveCorrections: string;

  noAnalyticsTitle: string;
  noAnalyticsSubtitle: string;
  analyticsHeading: string;
  noGradedPapersTitle: string;
  scanFirstSheet: string;
  pdfReport: string;
  exportCsv: string;
  classMean: string;
  passRateLabel: string;
  medianStdDev: string;
  scoreRangeLabel: string;
  scoreDistribution: string;
  scoreDistributionSub: string;
  needsReviewTitle: string;
  itemBreakdownHeading: string;
  correctRateSuffix: string;

  hostHeading: string;
  hostSubtitle: string;
  hostingActivePrefix: string;
  hostOfflineTitle: string;
  browserUrlLabel: string;
  startHostBtn: string;
  stopHostBtn: string;
  portSecurityTitle: string;
  requirePinTitle: string;
  requirePinSubtitle: string;
  browserPinLabel: string;
  pinTooShortHint: string;
  duplicateStudentWarning: string;
  batchDuplicateWarning: string;
  batchScanOrderWarning: string;
  hostNetworkTip: string;
  liveActivityTitle: string;
  noRequestsYet: string;
  selectQuizLabel: string;
  openHostConsoleBtn: string;
  openPortalWindowBtn: string;

  examTimeDefaultPresets: string[];
  examTimePresetsHint: string;
  addPresetLabel: string;
  resetPresetsLabel: string;
  removePresetDesc: string;

  excelAiBtn: string;
  excelAiDialogTitle: string;
  excelAiDialogSubtitle: string;
  exportExcelTemplateTitle: string;
  saveXlsxBtn: string;
  saveCsvTemplateBtn: string;
  copyAiPromptBtn: string;
  importExcelCsvTitle: string;
  importExcelCsvSubtitle: string;
  importExcelCsvBtn: string;
  excelColumnsSummary: string;
  importedSummaryFormat: (imported: number, written: number) => string;

  classesHeading: string;
  classesSubtitle: string;
  noClassesTitle: string;
  noClassesSubtitle: string;
  addClassBtn: string;
  editClassTitle: string;
  deleteClassTitle: string;
  classNameLabel: string;
  classSubjectLabel: string;
  academicYearLabel: string;
  addStudentBtn: string;
  editStudentTitle: string;
  deleteStudentTitle: string;
  studentFullNameLabel: string;
  studentNotesLabel: string;
  importRosterBtn: string;
  exportRosterTemplateBtn: string;
  rosterTemplateDialogTitle: string;
  rosterTemplateHelper: string;
  rosterImportPreviewTitle: string;
  rosterPreviewSummary: (students: number, classes: number) => string;
  fallbackClassPrompt: string;
  confirmImportBtn: string;
  scanClassBtn: string;
  studentsCountFormat: (n: number) => string;
  searchClassesPlaceholder: string;
  noStudentsInClass: string;
  allClassesFilter: string;
  noClassSelected: string;
  pickSavedStudent: string;
  searchStudentPickerHint: string;
  alreadyGradedTag: string;
  nextStudentLabel: string;
  clearStudentSelection: string;

  shuffleVersionsBtn: string;
  shuffleVersionsTitle: string;
  shuffleVersionsSubtitle: string;
  versionCountLabel: string;
  keepVersionAOriginalLabel: string;
  shuffleOptionsLabel: string;
  shuffleOptionsHint: string;
  saveVersionsBtn: string;
  saveAndExportMultiPdfBtn: string;

  saveWordDocx: string;
  examDocWordNote: string;

  curriculumLabel: string;
  curriculumPlaceholder: string;
  curriculumPresetsHint: string;
  curriculumDefaultPresets: string[];
  aiContextHint: string;

  omrCustomizeFieldsTitle: string;
  omrCustomizeFieldsSubtitle: string;
  omrFieldSchoolName: string;
  omrFieldExamTitle: string;
  omrFieldTemplateCode: string;
  omrFieldSubject: string;
  omrFieldExamTime: string;
  omrFieldQuestionSummary: string;
  omrFieldStudentName: string;
  omrFieldStudentId: string;
  omrFieldScoreBox: string;
  omrFieldColHeaders: string;
  omrFieldQuestionNums: string;
  omrFieldBubbleLetters: string;
  omrCustomLabelsTitle: string;
  omrCustomTitlePlaceholder: string;
  omrCustomNameLabel: string;
  omrCustomIdLabel: string;
  omrCustomScoreLabel: string;
  omrPresetShowAll: string;
  omrPresetMinimal: string;
  omrLivePreviewTitle: string;
  omrFieldCurriculum: string;

  layoutTemplatesTitle: string;
  layoutTemplatesSubtitle: string;
  saveAsReusableTemplateBtn: string;
  saveLayoutTemplateDialogTitle: string;
  templateNameLabel: string;
  templateNamePlaceholder: string;
  applyDefaultForUpcomingLabel: string;
  applyDefaultForUpcomingHint: string;
  applyToAllExistingBtn: string;
  loadDefaultLayoutBtn: string;
  defaultLayoutActiveBadge: string;
  defaultLayoutNoneHint: string;
  resetDefaultLayoutBtn: string;
  noSavedTemplatesHint: string;
  settingsSavedLayoutsTitle: string;
  settingsSavedLayoutsSubtitle: string;
  setAsDefaultBtn: string;
  deleteTemplateDesc: string;
  saveActionBtn: string;

  singleReviewModeLabel: string;
  batchModeLabel: string;
  batchQueueTitle: string;
  batchQueuedStatus: string;
  batchProcessingStatus: string;
  batchNeedsCheckStatus: string;
  batchFailedStatus: string;
  sendBatchToAnalytics: (n: number) => string;
  clearBatchQueueBtn: string;
  batchCapturedFlash: (seq: number) => string;
  swapSheetPrompt: string;
  importBatchPhotosLabel: string;
  autoAssignRosterLabel: string;
  updateQueuedSheetBtn: string;
  inspectSheetAction: string;
  removeFromQueueDesc: string;
  batchEmptyHint: string;
  pendingBatchBanner: (n: number) => string;
  syncBatchNowBtn: (n: number) => string;
  batchScanBtn: string;
  pauseBatchBtn: string;
  resumeBatchBtn: string;
  batchPausedPill: string;
  retrySheetBtn: string;
  clearFailedBtn: string;

  examHistoryHeading: string;
  examHistorySubtitle: string;
  noExamHistoryTitle: string;
  noExamHistorySubtitle: string;
  historyFilterAll: string;
  historyFilterScans: string;
  historyFilterExports: string;
  historyFilterExams: string;
  searchHistoryPlaceholder: string;
  clearHistoryBtn: string;
  clearHistoryConfirmTitle: string;
  clearHistoryConfirmBody: string;
  historyEventCreated: string;
  historyEventUpdated: string;
  historyEventSingleScan: string;
  historyEventBatchScan: string;
  historyEventExportDocx: string;
  historyEventExportPdf: string;
  historyEventExportOmr: string;
  historyEventVersions: string;
  historyTotalEventsLabel: string;
  historyBatchSessionsLabel: string;
  historySheetsGradedLabel: string;
  historyOpenAnalytics: string;
  historyOpenResults: string;
  historyDeletedExamTag: string;
  sheetsUnitShort: string;
  meanShortLabel: string;
  passShortLabel: string;

  backupSectionTitle: string;
  backupSectionSubtitle: string;
  backupExportJsonBtn: string;
  backupImportJsonBtn: string;
  backupFileHint: string;
  backupConfirmRestoreTitle: string;
  backupConfirmRestoreBody: string;

  shareExamTitle: string;
  shareVersionsLabel: string;
  sendAsFileBtn: string;
  showQrCodeBtn: string;
  shareAnswersWarning: string;
  includesVersionsText: (letters: string) => string;
  versionOfText: (letter: string, cur: number, total: number) => string;
  versionLabelText: (letter: string) => string;
  unkeyedQuestionText: (qList: string, single: boolean) => string;
  qrTooBigMessage: string;
  qrCodeImageDesc: string;
  listSeparator: string;

  importExamTitle: string;
  importFromFileBtn: string;
  scanExamCodeBtn: string;
  scanExamCodeHint: string;
  notAnExamCodeMessage: string;
  answerKeyIncluded: string;
  examAlreadyHereMessage: string;
  versionsAlreadyHereMessage: (here: number, total: number) => string;
  gradedSheetsKeepScoresWarning: string;
  importBtn: string;
  replaceMyCopyBtn: string;
  keepBothBtn: string;

  localizedDigits: (text: string) => string;
  localizedNumber: (value: number) => string;
  localizedExamTime: (raw: string) => string;
}

export function buildStrings(isArabic: boolean, numeralStyle: ArabicNumeralStyle): AppStrings {
  const cv = (text: string) =>
    isArabic && numeralStyle === ArabicNumeralStyle.EASTERN
      ? formatArabicNumerals(text, numeralStyle)
      : text;
  const ln = (value: number) => cv(String(value));

  if (!isArabic) {
    return {
      isArabic: false,
      numeralStyle,
      appTitle: 'OptiGrade',
      localBadge: '100% Local',
      languageToggleLabel: 'عربي',
      navQuizzes: 'Quizzes',
      navClasses: 'Classes',
      navScan: 'Scan',
      navResults: 'Results',
      navReports: 'Reports',
      navHost: 'Host',
      navSettings: 'Settings',
      navExamHistory: 'History',
      hostLive: 'Host Active',
      hostOff: 'Host Off',

      quizzesHeading: 'Quiz & Template Library',
      quizzesSubtitle: 'Mix Single, Multi (3), Multi (4), Yes/No, Text, or custom question types; export PNG or A4 PDF sheets.',
      noQuizzesTitle: 'No Quizzes Yet',
      noQuizzesSubtitle: 'Create your first template with Multi (3), Multi (4), Yes/No, Text, or custom types from Settings.',
      createQuizTemplate: 'Create Quiz Template',
      newQuizTemplate: 'New Quiz Template',
      editQuizTemplate: 'Edit Quiz Template',
      quizTitleLabel: 'Quiz Title *',
      subjectLabel: 'Subject',
      ptsPerQuestion: 'Pts / Q',
      questionsLabel: 'Questions',
      choicesLabel: 'Single-Choice Options',
      columnsLabel: 'Columns',
      scoringRuleLabel: 'Multi-Answer Grading Rule',
      defaultTypeForAll: 'Set All Questions Type',
      customTypesInSettings: '+ Custom (Settings)',
      answerKeyHeading: 'Exam Questions & Answer Key',
      answerKeyHint: 'Write each question, type options, and tap bubbles to set correct answers',
      expectedTextKeyPlaceholder: 'Accepted text (e.g. Paris | باريس)',
      saveAndGenerateTemplate: 'Save Exam',
      updateTemplate: 'Update Exam',
      saveAndGenerateExam: 'Save & Generate A4 Exam',
      updateAndGenerateExam: 'Update & Generate A4 Exam',
      cancel: 'Cancel',
      close: 'Close',
      delete: 'Delete',
      deleteQuizTitle: 'Delete Exam?',
      scanSheets: 'Scan',
      pngPdf: 'OMR Sheet',
      a4ExamPdf: 'A4 Exam PDF',
      sheetTemplateTitle: 'Answer Sheet Template',
      examDocumentTitle: 'A4 Exam Document',
      exportHelperText: 'Export PNG (8.5 cm strip) to paste into documents, or A4 PDF with cut-out strips.',
      examDocHelperText: 'A4 exam document with the compact 8–9 cm OMR box embedded directly on Page 1 (no separate page).',
      savePng: 'Download PNG',
      sharePng: 'Copy / Share PNG',
      savePdf: 'Download PDF',
      sharePdf: 'Open PDF',
      saveA4Pdf: 'Download A4 PDF',
      shareA4Pdf: 'Print / Share PDF',
      includeOmrPage: 'Include OMR Box (Page 1)',
      includeAnswerKeyPage: 'Include Teacher Key',
      pageOfFormat: (cur, total) => `Page ${cur} / ${total}`,
      multiAnswerBadge: 'Multi-Answer',
      mixedTypesBadge: 'Mixed Types',
      gradedUnit: 'Graded',
      questionsShort: 'Qs',
      writtenQuestionsBadge: 'Written Qs',

      questionsModeStepper: 'Write 1-by-1',
      questionsModeQuickKey: 'Quick Key Grid',
      usingSettingsDefaultsHint: 'Header from Settings',
      editInSettings: 'Settings',
      questionPromptLabel: 'Question Text',
      questionPromptPlaceholder: 'Type the question here...',
      optionTextPlaceholder: 'Option text',
      markCorrectHint: 'Tap bubble(s) to mark correct answer',
      prevQuestion: 'Previous',
      nextQuestion: 'Next',
      addQuestionBtn: '+ Question',
      questionOfFormat: (cur, total) => `Question ${cur} of ${total}`,

      editTemplateLayout: 'Edit Template',
      templateEditorHeading: 'Exam Template Layout',
      templateEditorSubtitle: 'Set page count, column layout, and place header/footer labels on your A4 sheet.',
      examPagesLabel: 'Exam Pages',
      examPagesAuto: 'Auto',
      examPagesUnit: 'Pages',
      examColumnsLabel: 'Exam Columns',
      examColumnUnit: 'Col',
      labelPlacementTitle: 'Place Header & Footer Labels',
      labelPlacementHint: '1) Select a label below or on the page  •  2) Click any zone on the A4 layout to move it there',
      tapZoneToPlaceHint: 'Click any dashed zone to place:',
      headerSectionLabel: 'Header Area',
      questionsBodyPreviewLabel: 'Questions Area',
      footerSectionLabel: 'Footer Area',
      hideSelectedLabel: 'Hide',
      resetLtrPreset: 'LTR Default',
      rtlArabicPreset: 'RTL Arabic',
      saveTemplateLayout: 'Save Layout',
      saveAndPreviewA4: 'Save & Preview A4',
      lblSchoolName: 'School',
      lblExamTitle: 'Title',
      lblSubject: 'Subject',
      lblExamTime: 'Time',
      lblTemplateCode: 'Code',
      lblStudentName: 'Student',
      lblStudentId: 'ID',
      lblScoreBox: 'Score',
      lblPageNumber: 'Page #',
      hiddenZoneTag: 'Hidden',
      omrSectionTitle: 'Compact OMR Box (Page 1)',
      omrWidthLabel: 'OMR Width',
      omrPlacementLabel: 'Position on Page 1',
      omrPosTopRight: 'Top Right',
      omrPosTopLeft: 'Top Left',
      omrPosBottomRight: 'Bottom Right',
      omrPosBottomLeft: 'Bottom Left',
      omrPosOff: 'Off',
      omrStripSizePreview: (w, h) => `${w.toFixed(1)} × ${h.toFixed(1)} cm`,

      appearanceSectionTitle: 'Appearance & Theme',
      themeLight: 'Light Mode',
      themeDark: 'Dark Mode',
      themeSystem: 'System',
      toggleThemeDesc: 'Switch Light / Dark theme',

      typeSingleChoice: 'Single',
      typeMultiChoice3: 'Multi (3)',
      typeMultiChoice4: 'Multi (4)',
      typeYesNo: 'Yes / No',
      typeTextAnswer: 'Text',
      yesLabel: 'Yes',
      noLabel: 'No',
      scoreExactMatch: 'Exact Match',
      scorePartialCredit: 'Partial Credit',
      scoreNegativePenalty: 'Negative Penalty',

      settingsHeading: 'Settings & Exam Defaults',
      settingsSubtitle: 'Set school, subject, exam time, language, and custom bubble question types.',
      languageSectionTitle: 'Interface Language',
      arabicNumeralsLabel: 'Arabic Numerals',
      numeralWesternLabel: 'Western (0-9)',
      numeralEasternLabel: 'Eastern (٠-٩)',
      examDefaultsTitle: 'School, Subject & Exam Time',
      examDefaultsSubtitle: 'Defined once here and automatically applied to every generated A4 exam header.',
      schoolNameLabel: 'School / Institution Name',
      schoolNamePlaceholder: 'e.g. Al-Noor Academy',
      defaultSubjectLabel: 'Subject',
      defaultSubjectPlaceholder: 'e.g. Mathematics / Biology',
      examTimeLabel: 'Exam Duration / Time',
      examTimePlaceholder: 'e.g. 1 hour / 1.5 hours',
      defaultQuizSettingsTitle: 'Default Quiz Preferences',
      defaultPointsLabel: 'Default Pts / Question',
      builtInTypesTitle: 'Built-In Question Types',
      customTypesSectionTitle: 'Custom Question Types',
      customTypesSubtitle: 'Need 5 options, 6 options, or custom bubble labels? Create reusable question types here.',
      createCustomType: 'Create Question Type',
      editCustomType: 'Edit Question Type',
      customTypeNameLabel: 'Question Type Name *',
      optionCountLabel: 'Number of Options',
      optionLabelsField: 'Bubble Labels (comma-separated, 2-6)',
      selectionRuleLabel: 'Answer Selection',
      singleAnswerRule: 'Single Answer',
      multiAnswerRule: 'Multi-Selection',
      previewLabel: 'Bubble Preview',
      saveCustomType: 'Save Question Type',
      noCustomTypesTitle: 'No Custom Types Yet',
      noCustomTypesSubtitle: 'Multi (3) and Multi (4) are built in. Create custom 2-6 option types here whenever needed.',
      deleteCustomTypeTitle: 'Delete Custom Type?',

      createQuizFirstTitle: 'Create a Quiz First',
      createQuizFirstSubtitle: 'Define a quiz template and answer key before scanning student sheets.',
      goToQuizzes: 'Go to Quizzes',
      fourCornersLocked: '4 Corners Locked • Ready',
      alignFourCorners: 'Align all 4 corner targets',
      pointCameraPrompt: 'Point camera at answer sheet',
      autoLockOn: 'Auto-Lock ON',
      manualMode: 'Manual',
      gradeNow: 'Grade',
      cameraPermissionTitle: 'Camera Ready',
      cameraPermissionRationale: 'OptiGrade uses your browser camera to detect corner markers, grade bubbles, and capture student answer sheet photos.',
      enableCamera: 'Start Camera',
      importPhoto: 'Import Photo',
      testSheetCv: 'Test Sheet CV',
      instantGradeReview: 'Instant Grade Review',
      discard: 'Discard',
      verifyLightMarksPrefix: 'Verify light marks on',
      studentNameRequired: 'Student Name *',
      studentIdLabel: 'ID',
      capturedSheetPhoto: 'Captured Sheet Picture',
      tapToEnlargeSheet: 'Click to inspect full sheet photo',
      showGradingOverlay: 'Grading Overlay',
      tapBubblesToAdjust: 'Review or adjust detected & written answers',
      typeStudentTextAnswer: 'Student written answer',
      saveResultLocally: 'Save Graded Sheet',
      writtenAnswerSnapshot: 'Written box crop',
      expectedKeyPrefix: 'Key:',
      correctWord: 'Correct',
      partialWord: 'Partial',
      wrongWord: 'Wrong',
      blankWord: 'Blank',

      studentResultsHeading: 'Student Results',
      activeQuizFilter: 'Active Quiz',
      allQuizzesFilter: 'All Quizzes',
      searchResultsPlaceholder: 'Search student name or ID...',
      noResultsTitle: 'No Graded Sheets Found',
      noResultsSubtitle: 'Scan a student answer sheet or run a test scan to view scores and captured sheet pictures here.',
      openScanner: 'Open Scanner',
      deleteResultTitle: 'Delete Student Result?',
      sheetBreakdown: 'Sheet Breakdown',
      viewSheetPicture: 'View Sheet Photo',
      noPhotoAttached: 'No sheet photo captured',
      saveCorrections: 'Save Corrections',

      noAnalyticsTitle: 'No Analytics Available',
      noAnalyticsSubtitle: 'Create a quiz and grade student sheets to generate score histograms and item analysis.',
      analyticsHeading: 'Performance Analytics',
      noGradedPapersTitle: 'No Graded Sheets Yet',
      scanFirstSheet: 'Scan First Sheet',
      pdfReport: 'PDF Report',
      exportCsv: 'Export CSV',
      classMean: 'Class Mean',
      passRateLabel: 'Pass Rate (>=60%)',
      medianStdDev: 'Median / StdDev',
      scoreRangeLabel: 'Range',
      scoreDistribution: 'Score Distribution',
      scoreDistributionSub: 'Student count across 20% score bands',
      needsReviewTitle: 'Needs Review (Lowest Accuracy)',
      itemBreakdownHeading: 'Item-by-Item Breakdown',
      correctRateSuffix: 'correct',

      hostHeading: 'Computer Exam Studio Portal',
      hostSubtitle: 'Launch a companion Computer Exam Studio tab synced locally with this browser so you can edit exams, export PDF/DOCX, and inspect analytics side-by-side.',
      hostingActivePrefix: 'Portal Active',
      hostOfflineTitle: 'Companion Portal Offline',
      browserUrlLabel: 'Companion Studio URL',
      startHostBtn: 'Activate Studio Portal',
      stopHostBtn: 'Disable Studio Portal',
      portSecurityTitle: 'Access PIN Security',
      requirePinTitle: 'Require Access PIN',
      requirePinSubtitle: 'Prompt companion portal tabs for a PIN before viewing student grades',
      browserPinLabel: 'Portal PIN (digits)',
      pinTooShortHint: 'Use 4-8 digits. A shorter PIN is not saved; the current one stays active.',
      duplicateStudentWarning: 'This student already has a result for this exam. Saving keeps both.',
      batchDuplicateWarning: 'Already has a result',
      batchScanOrderWarning: 'Name set by scan order: check it',
      hostNetworkTip: 'Tip: Open the Companion Studio URL in another browser window/tab on this device; changes sync automatically via local storage.',
      liveActivityTitle: 'Portal Activity Log',
      noRequestsYet: 'No portal activity yet. Activate the portal and open it in a browser tab.',
      selectQuizLabel: 'Active Quiz',
      openHostConsoleBtn: 'Studio Portal & Activity Logs',
      openPortalWindowBtn: 'Open Companion Studio',

      examTimeDefaultPresets: ['1 hour', '1.5 hours', '2 hours', '3 hours'],
      examTimePresetsHint: 'Saved duration options (click to select or add your own):',
      addPresetLabel: 'Add',
      resetPresetsLabel: 'Reset',
      removePresetDesc: 'Remove option',

      excelAiBtn: 'Excel / AI',
      excelAiDialogTitle: 'AI Excel & CSV Questions',
      excelAiDialogSubtitle: 'Export an Excel or CSV template to give your AI model, then import the AI-filled file to update all exam questions, options, and answers.',
      exportExcelTemplateTitle: '1. Export Template for AI Agent',
      saveXlsxBtn: 'Download Excel (.xlsx)',
      saveCsvTemplateBtn: 'Download CSV (.csv)',
      copyAiPromptBtn: 'Copy AI Prompt + Table',
      importExcelCsvTitle: '2. Import Filled File to Update Exam',
      importExcelCsvSubtitle: 'Select the .xlsx or .csv file generated by your AI model. Supports Single, Multi (3/4), Yes/No, Text, and custom options.',
      importExcelCsvBtn: 'Import Excel / CSV',
      excelColumnsSummary: 'Columns: Q# • Type • Question • Option A–F • Correct Answer',
      importedSummaryFormat: (imported, written) => `Imported ${imported} questions (${written} with text prompts)`,

      classesHeading: 'Classes & Students',
      classesSubtitle: 'Import classes and student rosters from Excel or CSV, then pick students directly when scanning sheets.',
      noClassesTitle: 'No Classes Yet',
      noClassesSubtitle: 'Import an Excel (.xlsx / .csv) file of your classes and students, or create a class manually.',
      addClassBtn: 'Add Class',
      editClassTitle: 'Edit Class',
      deleteClassTitle: 'Delete Class?',
      classNameLabel: 'Class / Section Name *',
      classSubjectLabel: 'Subject / Track',
      academicYearLabel: 'Academic Year',
      addStudentBtn: 'Add Student',
      editStudentTitle: 'Edit Student',
      deleteStudentTitle: 'Remove Student?',
      studentFullNameLabel: 'Full Name *',
      studentNotesLabel: 'Notes (optional)',
      importRosterBtn: 'Import Excel / CSV',
      exportRosterTemplateBtn: 'Excel Template',
      rosterTemplateDialogTitle: 'Student Roster Excel Template',
      rosterTemplateHelper: 'Download a ready-to-fill .xlsx or .csv roster with Class, Student ID, Full Name, and Notes columns (supports multiple Excel sheet tabs per class too).',
      rosterImportPreviewTitle: 'Confirm Roster Import',
      rosterPreviewSummary: (students, classes) => `${students} students across ${classes} class(es)`,
      fallbackClassPrompt: 'Default Class (if Class column missing)',
      confirmImportBtn: 'Import Roster',
      scanClassBtn: 'Scan Class',
      studentsCountFormat: (n) => `${n} students`,
      searchClassesPlaceholder: 'Search class, student name or ID...',
      noStudentsInClass: 'No students in this class yet.',
      allClassesFilter: 'All Classes',
      noClassSelected: 'Unassigned / Manual entry',
      pickSavedStudent: 'Pick Student from Class',
      searchStudentPickerHint: 'Filter students...',
      alreadyGradedTag: 'Graded',
      nextStudentLabel: 'Pre-select Student',
      clearStudentSelection: 'Clear',

      shuffleVersionsBtn: 'Shuffle Versions',
      shuffleVersionsTitle: 'Shuffle Exam Questions',
      shuffleVersionsSubtitle: 'Generate anti-cheating exam versions (A, B, C...) with reordered questions, auto-remapped answer keys, and a combined A4 PDF.',
      versionCountLabel: 'Number of Versions',
      keepVersionAOriginalLabel: 'Keep Version A in original question order',
      shuffleOptionsLabel: 'Also shuffle choice options (when option text is filled)',
      shuffleOptionsHint: 'Each version gets a unique code (-A, -B...) and its own answer key for scanning.',
      saveVersionsBtn: 'Save Versions',
      saveAndExportMultiPdfBtn: 'Save & Export A4 PDF',

      saveWordDocx: 'Download Word (.docx)',
      examDocWordNote: 'Word (.docx) embeds the OMR answer sheet as a crisp image inside the document.',

      curriculumLabel: 'Educational Curriculum',
      curriculumPlaceholder: 'e.g. Cambridge IGCSE / Common Core / National Curriculum',
      curriculumPresetsHint: 'Curriculum presets (click to select or type your own):',
      curriculumDefaultPresets: ['Common Core (US)', 'Cambridge IGCSE', 'IB Diploma', 'UK National', 'AP Syllabus'],
      aiContextHint: 'Subject & curriculum sent dynamically in the AI prompt:',

      omrCustomizeFieldsTitle: 'Customize OMR Fields & Labels',
      omrCustomizeFieldsSubtitle: 'Show or hide fields and labels inside the OMR box and customize label text with live preview.',
      omrFieldSchoolName: 'School Name',
      omrFieldExamTitle: 'Exam Title',
      omrFieldTemplateCode: 'Template Code',
      omrFieldSubject: 'Subject',
      omrFieldExamTime: 'Duration',
      omrFieldQuestionSummary: 'Q Count & Options',
      omrFieldStudentName: 'Student Name Line',
      omrFieldStudentId: 'Student ID Line',
      omrFieldScoreBox: 'Score Box',
      omrFieldColHeaders: 'Column Headers',
      omrFieldQuestionNums: 'Question Numbers',
      omrFieldBubbleLetters: 'Bubble Letters',
      omrCustomLabelsTitle: 'Custom OMR Label Text (Optional)',
      omrCustomTitlePlaceholder: 'Custom OMR title override',
      omrCustomNameLabel: 'Name Label',
      omrCustomIdLabel: 'ID Label',
      omrCustomScoreLabel: 'Score Label',
      omrPresetShowAll: 'Show All',
      omrPresetMinimal: 'Minimal (Grid Only)',
      omrLivePreviewTitle: 'Live OMR Sheet Preview',
      omrFieldCurriculum: 'Curriculum',

      layoutTemplatesTitle: 'Reusable Layout Templates',
      layoutTemplatesSubtitle: 'Save this formatting as default for all upcoming exams or as a reusable template.',
      saveAsReusableTemplateBtn: '+ Save as Template',
      saveLayoutTemplateDialogTitle: 'Save Layout Template',
      templateNameLabel: 'Template Name *',
      templateNamePlaceholder: 'e.g. 2-Col Exam + Top Right OMR',
      applyDefaultForUpcomingLabel: 'Save as default for all upcoming exams',
      applyDefaultForUpcomingHint: 'New exams automatically inherit this page layout & header fields.',
      applyToAllExistingBtn: 'Apply to All Existing Exams',
      loadDefaultLayoutBtn: 'Load Default',
      defaultLayoutActiveBadge: 'Active Default',
      defaultLayoutNoneHint: 'No default upcoming layout saved yet.',
      resetDefaultLayoutBtn: 'Reset Default',
      noSavedTemplatesHint: 'No reusable layout templates saved yet.',
      settingsSavedLayoutsTitle: 'Saved Exam Layouts & Templates',
      settingsSavedLayoutsSubtitle: 'The default layout applies automatically to upcoming exams; reuse any saved template in one tap.',
      setAsDefaultBtn: 'Set Default',
      deleteTemplateDesc: 'Delete template',
      saveActionBtn: 'Save',

      singleReviewModeLabel: 'Single Sheet',
      batchModeLabel: 'Batch Mode',
      batchQueueTitle: 'Batch Processing Queue',
      batchQueuedStatus: 'Queued',
      batchProcessingStatus: 'Processing...',
      batchNeedsCheckStatus: 'Verify',
      batchFailedStatus: 'Failed',
      sendBatchToAnalytics: (n) => `Queue to Analytics (${n})`,
      clearBatchQueueBtn: 'Clear',
      batchCapturedFlash: (seq) => `Captured #${seq} • Swap sheet`,
      swapSheetPrompt: 'Swap to next sheet',
      importBatchPhotosLabel: 'Import Batch',
      autoAssignRosterLabel: 'Auto-assign roster',
      updateQueuedSheetBtn: 'Update Queued Sheet',
      inspectSheetAction: 'Review sheet',
      removeFromQueueDesc: 'Remove from queue',
      batchEmptyHint: 'Point camera at Sheet #1 or import multiple photos to start queuing.',
      pendingBatchBanner: (n) => `${n} scanned sheet(s) queued in Batch Mode ready to sync into Analytics.`,
      syncBatchNowBtn: (n) => `Sync Batch (${n})`,
      batchScanBtn: 'Batch Scan',
      pauseBatchBtn: 'Pause',
      resumeBatchBtn: 'Resume',
      batchPausedPill: 'Batch Paused • Click Resume',
      retrySheetBtn: 'Retry',
      clearFailedBtn: 'Clear Failed',

      examHistoryHeading: 'Exam & Scan History',
      examHistorySubtitle: 'Timeline of exam templates, Word/PDF exports, single scans, and batch grading sessions.',
      noExamHistoryTitle: 'No Exam History Yet',
      noExamHistorySubtitle: 'Create an exam, export a Word/PDF paper, or grade sheets to build your timeline.',
      historyFilterAll: 'All',
      historyFilterScans: 'Scans & Batches',
      historyFilterExports: 'Exports',
      historyFilterExams: 'Exams',
      searchHistoryPlaceholder: 'Search title, code, class, or subject...',
      clearHistoryBtn: 'Clear History',
      clearHistoryConfirmTitle: 'Clear Exam History?',
      clearHistoryConfirmBody: 'This removes timeline entries only. Your exams and student results stay safe.',
      historyEventCreated: 'Exam Created',
      historyEventUpdated: 'Exam Updated',
      historyEventSingleScan: 'Sheet Graded',
      historyEventBatchScan: 'Batch Session',
      historyEventExportDocx: 'Exported Word (.docx)',
      historyEventExportPdf: 'Exported A4 PDF',
      historyEventExportOmr: 'Exported OMR Sheet',
      historyEventVersions: 'Shuffled Versions',
      historyTotalEventsLabel: 'Events',
      historyBatchSessionsLabel: 'Batches',
      historySheetsGradedLabel: 'Sheets',
      historyOpenAnalytics: 'Analytics',
      historyOpenResults: 'Results',
      historyDeletedExamTag: 'Archived',
      sheetsUnitShort: 'sheets',
      meanShortLabel: 'Mean',
      passShortLabel: 'Pass',

      backupSectionTitle: 'Local Workspace Backup & Restore',
      backupSectionSubtitle: 'Export or restore all exams, classes, student grades, custom question types, and layout templates in a single .json archive.',
      backupExportJsonBtn: 'Download Backup (.json)',
      backupImportJsonBtn: 'Restore from File',
      backupFileHint: 'Store this .json archive in Google Drive, iCloud, or local disk to transfer your entire workspace across devices.',
      backupConfirmRestoreTitle: 'Restore Backup Data?',
      backupConfirmRestoreBody: 'This will restore and merge all exams, rosters, graded results, custom question types, and exam history.',

      shareExamTitle: 'Share exam',
      shareVersionsLabel: 'Versions to send',
      sendAsFileBtn: 'Download .optigrade file',
      showQrCodeBtn: 'Show QR code',
      shareAnswersWarning: 'Anyone with this file or code can see the answers.',
      includesVersionsText: (letters) => `Includes versions ${letters}`,
      versionOfText: (letter, cur, total) => `Version ${letter} (${cur} of ${total})`,
      versionLabelText: (letter) => `Version ${letter}`,
      unkeyedQuestionText: (qList, single) =>
        single ? `Question ${qList} has no answer yet` : `Questions ${qList} have no answer yet`,
      qrTooBigMessage: 'This exam is too big for a code. Send it as a file instead.',
      qrCodeImageDesc: 'Exam QR code',
      listSeparator: ', ',

      importExamTitle: 'Import exam',
      importFromFileBtn: 'Import .optigrade',
      scanExamCodeBtn: 'Scan QR Code',
      scanExamCodeHint: 'Point camera at the exam QR code or upload a QR image',
      notAnExamCodeMessage: "This isn't an OptiGrade exam code",
      answerKeyIncluded: 'Answer key included',
      examAlreadyHereMessage: 'You already have this exam',
      versionsAlreadyHereMessage: (here, total) => `${here} of these ${total} versions are already saved`,
      gradedSheetsKeepScoresWarning: 'Sheets you already graded keep their old scores',
      importBtn: 'Import',
      replaceMyCopyBtn: 'Replace my copy',
      keepBothBtn: 'Keep both',

      localizedDigits: cv,
      localizedNumber: ln,
      localizedExamTime: (raw) => cv(raw.trim()),
    };
  }

  return {
    isArabic: true,
    numeralStyle,
    appTitle: 'OptiGrade',
    localBadge: cv('محلي 100%'),
    languageToggleLabel: 'EN',
    navQuizzes: 'الاختبارات',
    navClasses: 'الأقسام',
    navScan: 'المسح',
    navResults: 'النتائج',
    navReports: 'التقارير',
    navHost: 'الاستضافة',
    navSettings: 'الإعدادات',
    navExamHistory: 'السجل',
    hostLive: 'نشط',
    hostOff: 'متوقف',

    quizzesHeading: 'مكتبة الاختبارات والنماذج',
    quizzesSubtitle: cv('ادمج اختيار واحد ومتعدد (3) ومتعدد (4) ونعم/لا ونصي أو أنواع مخصصة، وصدّر قوالب PNG أو PDF.'),
    noQuizzesTitle: 'لا توجد اختبارات بعد',
    noQuizzesSubtitle: cv('أنشئ أول نموذج اختبار باختيار متعدد (3 أو 4) أو نعم/لا أو نصي أو أنواع مخصصة من الإعدادات.'),
    createQuizTemplate: 'إنشاء نموذج اختبار',
    newQuizTemplate: 'نموذج اختبار جديد',
    editQuizTemplate: 'تعديل نموذج الاختبار',
    quizTitleLabel: 'عنوان الاختبار *',
    subjectLabel: 'المادة',
    ptsPerQuestion: 'درجة/س',
    questionsLabel: 'عدد الأسئلة',
    choicesLabel: 'خيارات الاختيار الواحد',
    columnsLabel: 'الأعمدة',
    scoringRuleLabel: 'قاعدة تصحيح الإجابات المتعددة',
    defaultTypeForAll: 'تعيين نوع لجميع الأسئلة',
    customTypesInSettings: '+ نوع مخصص (الإعدادات)',
    answerKeyHeading: 'أسئلة الاختبار ونموذج الإجابة',
    answerKeyHint: 'اكتب كل سؤال وخياراته واضغط على الدائرة لتحديد الإجابة الصحيحة',
    expectedTextKeyPlaceholder: 'الإجابة المقبولة (مثال: الرياض | Riyadh)',
    saveAndGenerateTemplate: 'حفظ الاختبار',
    updateTemplate: 'تحديث الاختبار',
    saveAndGenerateExam: 'حفظ وإنشاء مستند A4',
    updateAndGenerateExam: 'تحديث وإنشاء مستند A4',
    cancel: 'إلغاء',
    close: 'إغلاق',
    delete: 'حذف',
    deleteQuizTitle: 'حذف الاختبار؟',
    scanSheets: 'مسح',
    pngPdf: 'ورقة OMR',
    a4ExamPdf: 'مستند A4',
    sheetTemplateTitle: 'قالب ورقة الإجابة',
    examDocumentTitle: 'مستند الاختبار (A4)',
    exportHelperText: cv('صدّر صورة PNG (بعرض 8.5 سم) لإدراجها في مستنداتك، أو PDF A4 بشرائط جاهزة للقص.'),
    examDocHelperText: cv('مستند اختبار A4 يتضمن مربع الإجابة OMR المدمج (8-9 سم) مباشرة في الصفحة الأولى دون صفحة منفصلة.'),
    savePng: 'تحميل PNG',
    sharePng: 'نسخ / مشاركة PNG',
    savePdf: 'تحميل PDF',
    sharePdf: 'فتح PDF',
    saveA4Pdf: 'تحميل مستند A4',
    shareA4Pdf: 'طباعة / مشاركة PDF',
    includeOmrPage: cv('تضمين مربع OMR (صفحة 1)'),
    includeAnswerKeyPage: 'إرفاق مفتاح المعلم',
    pageOfFormat: (cur, total) => cv(`صفحة ${cur} من ${total}`),
    multiAnswerBadge: 'إجابات متعددة',
    mixedTypesBadge: 'أنواع مختلطة',
    gradedUnit: 'مُصحّح',
    questionsShort: 'سؤال',
    writtenQuestionsBadge: 'أسئلة مكتوبة',

    questionsModeStepper: 'سؤال بسؤال',
    questionsModeQuickKey: 'شبكة المفاتيح',
    usingSettingsDefaultsHint: 'ترويسة من الإعدادات',
    editInSettings: 'الإعدادات',
    questionPromptLabel: 'نص السؤال',
    questionPromptPlaceholder: 'اكتب نص السؤال هنا...',
    optionTextPlaceholder: 'نص الخيار',
    markCorrectHint: 'اضغط على الدائرة لتحديد الإجابة الصحيحة',
    prevQuestion: 'السابق',
    nextQuestion: 'التالي',
    addQuestionBtn: '+ سؤال',
    questionOfFormat: (cur, total) => cv(`سؤال ${cur} من ${total}`),

    editTemplateLayout: 'تعديل القالب',
    templateEditorHeading: 'محرر قالب الاختبار',
    templateEditorSubtitle: 'حدد عدد صفحات الاختبار والأعمدة، وضع التسميات في أماكنها الصحيحة على صفحة A4.',
    examPagesLabel: 'عدد صفحات الاختبار',
    examPagesAuto: 'تلقائي',
    examPagesUnit: 'صفحات',
    examColumnsLabel: 'عدد الأعمدة في الاختبار',
    examColumnUnit: 'عمود',
    labelPlacementTitle: 'ترتيب تسميات الترويسة والتذييل',
    labelPlacementHint: cv('1) اختر تسمية بالأسفل أو على الورقة  •  2) اضغط على أي مربع في صفحة A4 لنقلها إليه'),
    tapZoneToPlaceHint: 'اضغط على أي مربع لوضع:',
    headerSectionLabel: 'منطقة الترويسة',
    questionsBodyPreviewLabel: 'منطقة الأسئلة',
    footerSectionLabel: 'التذييل',
    hideSelectedLabel: 'إخفاء',
    resetLtrPreset: 'افتراضي (يسار-يمين)',
    rtlArabicPreset: 'تخطيط عربي (يمين-يسار)',
    saveTemplateLayout: 'حفظ القالب',
    saveAndPreviewA4: 'حفظ ومعاينة A4',
    lblSchoolName: 'المدرسة',
    lblExamTitle: 'العنوان',
    lblSubject: 'المادة',
    lblExamTime: 'الوقت',
    lblTemplateCode: 'الرمز',
    lblStudentName: 'اسم الطالب',
    lblStudentId: 'الرقم',
    lblScoreBox: 'الدرجة',
    lblPageNumber: 'الصفحة',
    hiddenZoneTag: 'مخفي',
    omrSectionTitle: 'مربع OMR المدمج (الصفحة الأولى)',
    omrWidthLabel: 'عرض مربع OMR',
    omrPlacementLabel: 'موضعه في الصفحة الأولى',
    omrPosTopRight: 'أعلى اليمين',
    omrPosTopLeft: 'أعلى اليسار',
    omrPosBottomRight: 'أسفل اليمين',
    omrPosBottomLeft: 'أسفل اليسار',
    omrPosOff: 'إخفاء',
    omrStripSizePreview: (w, h) => cv(`${w.toFixed(1)} × ${h.toFixed(1)} سم`),

    appearanceSectionTitle: 'المظهر والسمة',
    themeLight: 'الوضع الفاتح',
    themeDark: 'الوضع الداكن',
    themeSystem: 'تلقائي',
    toggleThemeDesc: 'تبديل الوضع الفاتح / الداكن',

    typeSingleChoice: 'اختيار',
    typeMultiChoice3: cv('متعدد (3)'),
    typeMultiChoice4: cv('متعدد (4)'),
    typeYesNo: 'نعم/لا',
    typeTextAnswer: 'نصي',
    yesLabel: 'نعم',
    noLabel: 'لا',
    scoreExactMatch: 'تطابق تام',
    scorePartialCredit: 'درجة جزئية',
    scoreNegativePenalty: 'خصم للخطأ',

    settingsHeading: 'الإعدادات وترويسة الاختبار',
    settingsSubtitle: 'تعيين المدرسة والمادة ومدة الاختبار واللغة وأنواع الأسئلة المخصصة.',
    languageSectionTitle: 'لغة الواجهة',
    arabicNumeralsLabel: 'الأرقام في العربية',
    numeralWesternLabel: 'غربية (0-9)',
    numeralEasternLabel: 'شرقية (٠-٩)',
    examDefaultsTitle: 'المدرسة والمادة ومدة الاختبار',
    examDefaultsSubtitle: 'تُضبط مرة واحدة هنا وتُدرج تلقائياً في ترويسة كل مستند اختبار A4.',
    schoolNameLabel: 'اسم المدرسة / المؤسسة',
    schoolNamePlaceholder: 'مثال: ثانوية النور',
    defaultSubjectLabel: 'المادة الدراسية',
    defaultSubjectPlaceholder: 'مثال: الرياضيات / الأحياء',
    examTimeLabel: 'مدة / وقت الاختبار',
    examTimePlaceholder: 'مثال: ساعة واحدة / ساعة ونصف',
    defaultQuizSettingsTitle: 'الإعدادات الافتراضية للاختبار',
    defaultPointsLabel: 'النقاط الافتراضية لكل سؤال',
    builtInTypesTitle: 'أنواع الأسئلة المدمجة',
    customTypesSectionTitle: 'أنواع الأسئلة المخصصة',
    customTypesSubtitle: cv('هل تحتاج 5 أو 6 خيارات أو تسميات خاصة؟ أنشئ أنواع أسئلة جديدة هنا لاستخدامها في اختباراتك.'),
    createCustomType: 'إنشاء نوع سؤال جديد',
    editCustomType: 'تعديل نوع السؤال',
    customTypeNameLabel: 'اسم نوع السؤال *',
    optionCountLabel: 'عدد الخيارات',
    optionLabelsField: cv('تسميات الدوائر (مفصولة بفاصلة، 2-6)'),
    selectionRuleLabel: 'نمط الاختيار',
    singleAnswerRule: 'إجابة واحدة',
    multiAnswerRule: 'اختيار متعدد',
    previewLabel: 'معاينة الدوائر',
    saveCustomType: 'حفظ نوع السؤال',
    noCustomTypesTitle: 'لا توجد أنواع مخصصة بعد',
    noCustomTypesSubtitle: cv('يتوفر متعدد (3) ومتعدد (4) افتراضياً. أنشئ أنواعاً مخصصة من 2 إلى 6 خيارات هنا متى شئت.'),
    deleteCustomTypeTitle: 'حذف النوع المخصص؟',

    createQuizFirstTitle: 'أنشئ اختباراً أولاً',
    createQuizFirstSubtitle: 'حدد نموذج الاختبار ومفتاح الإجابة قبل البدء بمسح أوراق الطلاب.',
    goToQuizzes: 'الانتقال للاختبارات',
    fourCornersLocked: 'تم قفل الزوايا الأربع • جاهز',
    alignFourCorners: 'قم بمحاذاة علامات الزوايا الأربع',
    pointCameraPrompt: 'وجّه الكاميرا نحو ورقة الإجابة',
    autoLockOn: 'التقاط تلقائي',
    manualMode: 'يدوي',
    gradeNow: 'تصحيح',
    cameraPermissionTitle: 'تشغيل الكاميرا',
    cameraPermissionRationale: 'يستخدم التطبيق كاميرا المتصفح لاكتشاف علامات الزوايا وتصحيح التظليل وحفظ صورة ورقة الطالب.',
    enableCamera: 'تفعيل الكاميرا',
    importPhoto: 'استيراد صورة',
    testSheetCv: 'تجربة المسح',
    instantGradeReview: 'مراجعة التصحيح الفوري',
    discard: 'تجاهل',
    verifyLightMarksPrefix: 'يرجى التحقق من التظليل الخفيف في',
    studentNameRequired: 'اسم الطالب *',
    studentIdLabel: 'الرقم',
    capturedSheetPhoto: 'صورة ورقة الإجابة الملتقطة',
    tapToEnlargeSheet: 'اضغط لتكبير صورة الورقة ومعاينة التصحيح',
    showGradingOverlay: 'تظليل التصحيح',
    tapBubblesToAdjust: 'راجع أو عدّل الإجابات المكتشفة والنصية',
    typeStudentTextAnswer: 'إجابة الطالب النصية',
    saveResultLocally: 'حفظ الورقة المصححة',
    writtenAnswerSnapshot: 'مقتطف الإجابة المكتوبة',
    expectedKeyPrefix: 'المفتاح:',
    correctWord: 'صحيح',
    partialWord: 'جزئي',
    wrongWord: 'خطأ',
    blankWord: 'فارغ',

    studentResultsHeading: 'نتائج الطلاب',
    activeQuizFilter: 'الاختبار الحالي',
    allQuizzesFilter: 'كل الاختبارات',
    searchResultsPlaceholder: 'ابحث باسم الطالب أو رقمه...',
    noResultsTitle: 'لا توجد أوراق مصححة',
    noResultsSubtitle: 'امسح ورقة إجابة أو شغّل المسح التجريبي لعرض الدرجات وصور الأوراق هنا.',
    openScanner: 'فتح الماسح',
    deleteResultTitle: 'حذف نتيجة الطالب؟',
    sheetBreakdown: 'تفاصيل ورقة الطالب',
    viewSheetPicture: 'عرض صورة الورقة',
    noPhotoAttached: 'لا توجد صورة ورقة محفوظة',
    saveCorrections: 'حفظ التعديلات',

    noAnalyticsTitle: 'لا توجد تحليلات متاحة',
    noAnalyticsSubtitle: 'أنشئ اختباراً وصحّح أوراق الطلاب لعرض توزيع الدرجات وتحليل الأسئلة.',
    analyticsHeading: 'تحليل الأداء',
    noGradedPapersTitle: 'لا توجد أوراق مصححة بعد',
    scanFirstSheet: 'امسح أول ورقة',
    pdfReport: 'تقرير PDF',
    exportCsv: 'تصدير CSV',
    classMean: 'المتوسط العام',
    passRateLabel: cv('نسبة النجاح (>=60%)'),
    medianStdDev: 'الوسيط / الانحراف',
    scoreRangeLabel: 'النطاق',
    scoreDistribution: 'توزيع الدرجات',
    scoreDistributionSub: 'عدد الطلاب عبر شرائح الدرجات',
    needsReviewTitle: 'أسئلة تحتاج مراجعة',
    itemBreakdownHeading: 'تحليل كل سؤال',
    correctRateSuffix: 'إجابة صحيحة',

    hostHeading: 'استوديو الاختبارات على الكمبيوتر',
    hostSubtitle: 'فعّل بوابة الاستوديو المرافقة المتزامنة محلياً مع هذا المتصفح لتعديل الاختبارات وتصدير PDF/DOCX ومتابعة النتائج.',
    hostingActivePrefix: 'البوابة نشطة',
    hostOfflineTitle: 'بوابة الاستوديو متوقفة',
    browserUrlLabel: 'رابط الاستوديو المرافق',
    startHostBtn: 'تفعيل بوابة الاستوديو',
    stopHostBtn: 'إيقاف بوابة الاستوديو',
    portSecurityTitle: 'أمان الوصول برمز PIN',
    requirePinTitle: 'تفعيل رمز مرور PIN',
    requirePinSubtitle: 'طلب رمز PIN قبل عرض درجات الطلبة في البوابة المرافقة',
    browserPinLabel: 'رمز PIN (أرقام)',
    pinTooShortHint: 'استخدم من 4 إلى 8 أرقام. الرمز الأقصر لا يُحفظ ويبقى الرمز الحالي فعّالاً.',
    duplicateStudentWarning: 'لهذا الطالب نتيجة سابقة في هذا الاختبار. الحفظ يُبقي النتيجتين.',
    batchDuplicateWarning: 'له نتيجة سابقة',
    batchScanOrderWarning: 'الاسم حسب ترتيب المسح: تحقّق منه',
    hostNetworkTip: 'تلميح: افتح رابط الاستوديو المرافق في نافذة أو تبويب آخر على نفس الجهاز؛ تتم المزامنة محلياً وفورياً.',
    liveActivityTitle: 'سجل نشاط البوابة',
    noRequestsYet: 'لا يوجد نشاط بعد. فعّل البوابة وافتحها في تبويب متصفح.',
    selectQuizLabel: 'الاختبار النشط',
    openHostConsoleBtn: 'البوابة وسجل النشاط',
    openPortalWindowBtn: 'فتح البوابة المرافقة',

    examTimeDefaultPresets: ['ساعة واحدة', 'ساعة ونصف', 'ساعتين', cv('3 ساعات')],
    examTimePresetsHint: 'خيارات المدة المحفوظة (اضغط للاختيار أو أضف مدة مخصصة):',
    addPresetLabel: 'إضافة',
    resetPresetsLabel: 'استعادة الافتراضي',
    removePresetDesc: 'إزالة الخيار',

    excelAiBtn: 'إكسل / AI',
    excelAiDialogTitle: 'قالب إكسل و CSV للذكاء الاصطناعي',
    excelAiDialogSubtitle: 'صدّر قالب Excel أو CSV لنسخه أو رفعه لنموذج الذكاء الاصطناعي، ثم استورد الملف المعبأ لتحديث أسئلة الاختبار وخياراته وإجاباته.',
    exportExcelTemplateTitle: cv('1. تصدير القالب لنموذج الذكاء الاصطناعي'),
    saveXlsxBtn: 'تحميل Excel (.xlsx)',
    saveCsvTemplateBtn: 'تحميل CSV (.csv)',
    copyAiPromptBtn: 'نسخ أمر AI والجدول',
    importExcelCsvTitle: cv('2. استيراد الملف المعبأ لتحديث الاختبار'),
    importExcelCsvSubtitle: cv('اختر ملف .xlsx أو .csv الذي أنشأه الذكاء الاصطناعي. يدعم اختيار واحد ومتعدد (3/4) ونعم/لا ونصي.'),
    importExcelCsvBtn: 'استيراد Excel / CSV',
    excelColumnsSummary: 'الأعمدة: Q# • Type • Question • Option A–F • Correct Answer',
    importedSummaryFormat: (imported, written) => cv(`تم استيراد ${imported} سؤال (${written} بنص سؤال)`),

    classesHeading: 'الأقسام والطلبة',
    classesSubtitle: 'استورد أقسامك وقوائم الطلبة من ملف Excel أو CSV، واختر الطالب مباشرة عند مسح ورقته.',
    noClassesTitle: 'لا توجد أقسام بعد',
    noClassesSubtitle: 'استورد ملف Excel (.xlsx / .csv) يضم أقسامك وطلبتك، أو أضف قسماً يدوياً.',
    addClassBtn: 'إضافة قسم',
    editClassTitle: 'تعديل القسم',
    deleteClassTitle: 'حذف القسم؟',
    classNameLabel: 'اسم القسم / الفوج *',
    classSubjectLabel: 'المادة / الشعبة',
    academicYearLabel: 'السنة الدراسية',
    addStudentBtn: 'إضافة طالب',
    editStudentTitle: 'تعديل بيانات الطالب',
    deleteStudentTitle: 'حذف الطالب؟',
    studentFullNameLabel: 'الاسم واللقب *',
    studentNotesLabel: 'ملاحظات (اختياري)',
    importRosterBtn: 'استيراد Excel / CSV',
    exportRosterTemplateBtn: 'قالب Excel',
    rosterTemplateDialogTitle: 'قالب إكسل لقائمة الطلبة',
    rosterTemplateHelper: 'نزّل ملف .xlsx أو .csv جاهزاً بأعمدة القسم، رقم الطالب، الاسم واللقب والملاحظات (كما يدعم تبويبات متعددة لكل قسم).',
    rosterImportPreviewTitle: 'تأكيد استيراد القائمة',
    rosterPreviewSummary: (students, classes) => cv(`${students} طالب في ${classes} قسم`),
    fallbackClassPrompt: 'القسم الافتراضي (عند غياب عمود القسم)',
    confirmImportBtn: 'استيراد القائمة',
    scanClassBtn: 'مسح القسم',
    studentsCountFormat: (n) => cv(`${n} طالب`),
    searchClassesPlaceholder: 'ابحث باسم القسم أو الطالب أو رقمه...',
    noStudentsInClass: 'لا يوجد طلبة في هذا القسم بعد.',
    allClassesFilter: 'كل الأقسام',
    noClassSelected: 'بدون قسم / إدخال يدوي',
    pickSavedStudent: 'اختر طالباً من القائمة',
    searchStudentPickerHint: 'ابحث في قائمة الطلبة...',
    alreadyGradedTag: 'مُصحّح',
    nextStudentLabel: 'تحديد الطالب التالي',
    clearStudentSelection: 'مسح',

    shuffleVersionsBtn: 'خلط النماذج',
    shuffleVersionsTitle: 'خلط أسئلة الاختبار (منع الغش)',
    shuffleVersionsSubtitle: 'أنشئ نماذج متعددة (A، B، C...) بترتيب أسئلة مختلف ومفاتيح إجابة محدثة تلقائياً مع ملف PDF موحد للطباعة.',
    versionCountLabel: 'عدد النماذج',
    keepVersionAOriginalLabel: 'إبقاء النموذج A بالترتيب الأصلي',
    shuffleOptionsLabel: 'خلط ترتيب الخيارات أيضاً (عند كتابة نص الخيارات)',
    shuffleOptionsHint: 'يحصل كل نموذج على رمز فريد (-A، -B...) ومفتاح تصحيح خاص به عند المسح.',
    saveVersionsBtn: 'حفظ النماذج',
    saveAndExportMultiPdfBtn: 'حفظ وتصدير PDF موحد',

    saveWordDocx: 'تحميل Word (.docx)',
    examDocWordNote: 'يدرج ملف Word (.docx) ورقة الإجابة OMR كصورة واضحة داخل المستند مع الأسئلة.',

    curriculumLabel: 'المنهج الدراسي',
    curriculumPlaceholder: 'مثال: المنهج الجزائري / السعودي / المصري / Cambridge',
    curriculumPresetsHint: 'مناهج شائعة (اضغط للاختيار أو اكتب منهجك):',
    curriculumDefaultPresets: ['المنهج الجزائري', 'المنهج السعودي', 'المنهج المصري', 'المنهج المغربي', 'منهج كامبريدج'],
    aiContextHint: 'يُدرج التخصص والمنهج الدراسي مباشرة في أمر الذكاء الاصطناعي:',

    omrCustomizeFieldsTitle: 'تخصيص حقول وتسميات ورقة OMR',
    omrCustomizeFieldsSubtitle: 'أظهر أو أخفِ حقول وتسميات مربع OMR وعدّل نصوص التسميات مع معاينة حية.',
    omrFieldSchoolName: 'اسم المدرسة',
    omrFieldExamTitle: 'عنوان الاختبار',
    omrFieldTemplateCode: 'رمز النموذج',
    omrFieldSubject: 'المادة',
    omrFieldExamTime: 'المدة',
    omrFieldQuestionSummary: 'ملخص الأسئلة والخيارات',
    omrFieldStudentName: 'سطر اسم الطالب',
    omrFieldStudentId: 'سطر رقم الطالب',
    omrFieldScoreBox: 'خانة الدرجة',
    omrFieldColHeaders: 'رؤوس الأعمدة (Q#, A..)',
    omrFieldQuestionNums: 'أرقام الأسئلة (01..)',
    omrFieldBubbleLetters: 'الحروف داخل الدوائر',
    omrCustomLabelsTitle: 'تعديل نصوص تسميات OMR (اختياري)',
    omrCustomTitlePlaceholder: 'عنوان بديل لمربع OMR',
    omrCustomNameLabel: 'تسمية الاسم',
    omrCustomIdLabel: 'تسمية الرقم',
    omrCustomScoreLabel: 'تسمية الدرجة',
    omrPresetShowAll: 'إظهار الكل',
    omrPresetMinimal: 'مضغوط (دوائر فقط)',
    omrLivePreviewTitle: 'معاينة ورقة OMR المباشرة',
    omrFieldCurriculum: 'المنهج الدراسي',

    layoutTemplatesTitle: 'قوالب التخطيط القابلة لإعادة الاستخدام',
    layoutTemplatesSubtitle: 'احفظ هذا التخطيط كإعداد افتراضي لجميع الاختبارات القادمة أو كقالب جاهز.',
    saveAsReusableTemplateBtn: '+ حفظ كقالب',
    saveLayoutTemplateDialogTitle: 'حفظ قالب التخطيط',
    templateNameLabel: 'اسم القالب *',
    templateNamePlaceholder: 'مثال: فرض عمودين مع OMR يمين',
    applyDefaultForUpcomingLabel: 'حفظ كافتراضي لجميع الاختبارات القادمة',
    applyDefaultForUpcomingHint: 'تُطبق هذه الأبعاد والحقول تلقائياً على أي اختبار جديد.',
    applyToAllExistingBtn: 'تطبيق على كل الاختبارات الحالية',
    loadDefaultLayoutBtn: 'تحميل التخطيط الافتراضي',
    defaultLayoutActiveBadge: 'افتراضي نشط',
    defaultLayoutNoneHint: 'لا يوجد تخطيط افتراضي محفوظ بعد.',
    resetDefaultLayoutBtn: 'إعادة ضبط الافتراضي',
    noSavedTemplatesHint: 'لا توجد قوالب تخطيط محفوظة بعد.',
    settingsSavedLayoutsTitle: 'قوالب وتخطيطات الصفحة المحفوظة',
    settingsSavedLayoutsSubtitle: 'يُطبَّق التخطيط الافتراضي تلقائياً على الاختبارات القادمة، ويمكنك إعادة استخدام أي قالب بضغطة واحدة.',
    setAsDefaultBtn: 'تعيين كافتراضي',
    deleteTemplateDesc: 'حذف القالب',
    saveActionBtn: 'حفظ',

    singleReviewModeLabel: 'ورقة واحدة',
    batchModeLabel: 'مسح متتابع (دفعة)',
    batchQueueTitle: 'قائمة انتظار الدفعة',
    batchQueuedStatus: 'بالانتظار',
    batchProcessingStatus: 'جاري التحليل...',
    batchNeedsCheckStatus: 'يحتاج مراجعة',
    batchFailedStatus: 'تعذّر القفل',
    sendBatchToAnalytics: (n) => cv(`إرسال إلى النتائج والتحليلات (${n})`),
    clearBatchQueueBtn: 'مسح الدفعة',
    batchCapturedFlash: (seq) => cv(`تم الالتقاط #${seq} • بدّل الورقة`),
    swapSheetPrompt: 'بدّل الورقة للمسح التالي',
    importBatchPhotosLabel: 'استيراد صور',
    autoAssignRosterLabel: 'تعيين الطلبة تلقائياً',
    updateQueuedSheetBtn: 'تحديث في قائمة الانتظار',
    inspectSheetAction: 'مراجعة الورقة',
    removeFromQueueDesc: 'إزالة من الدفعة',
    batchEmptyHint: 'وجّه الكاميرا نحو الورقة الأولى أو استورد عدة صور لبدء طابور الدفعة.',
    pendingBatchBanner: (n) => cv(`توجد ${n} ورقة مصححة في طابور المسح المتتابع بانتظار المزامنة مع التحليلات.`),
    syncBatchNowBtn: (n) => cv(`مزامنة (${n})`),
    batchScanBtn: 'مسح متتابع',
    pauseBatchBtn: 'إيقاف مؤقت',
    resumeBatchBtn: 'استئناف',
    batchPausedPill: 'المسح المتتابع متوقف مؤقتاً',
    retrySheetBtn: 'إعادة',
    clearFailedBtn: 'إزالة الفاشلة',

    examHistoryHeading: 'سجل الاختبارات والدفعات',
    examHistorySubtitle: 'تتبع إنشاء الاختبارات، تصدير Word/PDF، المسح الفردي، وجلسات المسح المتتابع مع الإحصائيات.',
    noExamHistoryTitle: 'لا يوجد سجل اختبارات بعد',
    noExamHistorySubtitle: 'أنشئ اختباراً أو صدّر ملف Word/PDF أو امسح أوراق الطلبة لبناء السجل تلقائياً.',
    historyFilterAll: 'الكل',
    historyFilterScans: 'المسح والدفعات',
    historyFilterExports: 'Word و PDF',
    historyFilterExams: 'الاختبارات',
    searchHistoryPlaceholder: 'ابحث بعنوان الاختبار أو الرمز أو القسم...',
    clearHistoryBtn: 'مسح السجل',
    clearHistoryConfirmTitle: 'مسح سجل الاختبارات؟',
    clearHistoryConfirmBody: 'سيتم حذف سجل الأحداث فقط ولن تتأثر الاختبارات أو درجات الطلبة.',
    historyEventCreated: 'إنشاء اختبار',
    historyEventUpdated: 'تحديث اختبار',
    historyEventSingleScan: 'تصحيح ورقة',
    historyEventBatchScan: 'جلسة مسح متتابع',
    historyEventExportDocx: 'تصدير Word (.docx)',
    historyEventExportPdf: 'تصدير A4 PDF',
    historyEventExportOmr: 'تصدير قالب OMR',
    historyEventVersions: 'توليد نماذج مخلوطة',
    historyTotalEventsLabel: 'إجمالي الأحداث',
    historyBatchSessionsLabel: 'جلسات الدفعات',
    historySheetsGradedLabel: 'الأوراق المصححة',
    historyOpenAnalytics: 'التحليلات',
    historyOpenResults: 'النتائج',
    historyDeletedExamTag: 'مؤرشف',
    sheetsUnitShort: 'ورقة',
    meanShortLabel: 'المتوسط',
    passShortLabel: 'النجاح',

    backupSectionTitle: 'النسخ الاحتياطي والاستعادة المحلية',
    backupSectionSubtitle: 'صدّر أو استعد جميع الاختبارات والأقسام ونتائج الطلبة والأنواع المخصصة في ملف .json واحد.',
    backupExportJsonBtn: 'تحميل نسخة احتياطية (.json)',
    backupImportJsonBtn: 'استعادة من ملف',
    backupFileHint: 'احتفظ بملف .json في Google Drive أو جهازك لنقل كامل بياناتك بسهولة.',
    backupConfirmRestoreTitle: 'استعادة البيانات من النسخة الاحتياطية؟',
    backupConfirmRestoreBody: 'سيتم دمج واستعادة جميع الاختبارات والأقسام والطلبة والنتائج وسجل الاختبارات من نسختك الاحتياطية.',

    shareExamTitle: 'مشاركة الاختبار',
    shareVersionsLabel: 'النماذج المراد إرسالها',
    sendAsFileBtn: 'تحميل ملف .optigrade',
    showQrCodeBtn: 'عرض رمز QR',
    shareAnswersWarning: 'يمكن لأي شخص لديه هذا الملف أو الرمز رؤية الإجابات.',
    includesVersionsText: (letters) => `يشمل النماذج ${letters}`,
    versionOfText: (letter, cur, total) => cv(`النموذج ${letter} (${cur} من ${total})`),
    versionLabelText: (letter) => `النموذج ${letter}`,
    unkeyedQuestionText: (qList, single) =>
      single ? `لم تُحدَّد إجابة للسؤال: ${qList}` : `لم تُحدَّد إجابة للأسئلة: ${qList}`,
    qrTooBigMessage: 'هذا الاختبار أكبر من أن يتّسع له رمز. أرسله كملف بدلاً من ذلك.',
    qrCodeImageDesc: 'رمز QR للاختبار',
    listSeparator: '، ',

    importExamTitle: 'استيراد اختبار',
    importFromFileBtn: 'استيراد .optigrade',
    scanExamCodeBtn: 'مسح رمز QR',
    scanExamCodeHint: 'وجّه الكاميرا نحو رمز الاختبار أو ارفع صورة QR',
    notAnExamCodeMessage: 'هذا ليس رمز اختبار OptiGrade',
    answerKeyIncluded: 'يتضمن مفتاح الإجابة',
    examAlreadyHereMessage: 'هذا الاختبار موجود لديك مسبقًا',
    versionsAlreadyHereMessage: (here, total) => cv(`النماذج الموجودة مسبقًا: ${here} من ${total}`),
    gradedSheetsKeepScoresWarning: 'الأوراق التي صحّحتها سابقًا تحتفظ بدرجاتها القديمة',
    importBtn: 'استيراد',
    replaceMyCopyBtn: 'استبدال نسختي',
    keepBothBtn: 'الاحتفاظ بالنسختين',

    localizedDigits: cv,
    localizedNumber: ln,
    localizedExamTime: (raw) => {
      const trimmed = raw.trim();
      const mapped =
        trimmed.toLowerCase() === '60 min' || trimmed === '60 دقيقة' ? 'ساعة واحدة' : trimmed;
      return cv(mapped);
    },
  };
}
