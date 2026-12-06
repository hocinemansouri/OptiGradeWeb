export const ExamBounds = {
  MinQuestions: 1,
  MaxQuestions: 60,
  DefaultQuestionCount: 20,
  MinChoices: 3,
  MaxChoices: 5,
  DefaultChoices: 4,
  MinColumns: 1,
  MaxColumns: 3,
  MinPages: 0,
  MaxPages: 12,
  MinOmrWidthCm: 8.0,
  MaxOmrWidthCm: 9.5,
  DefaultOmrWidthCm: 8.5,
  OmrWidthPresetsCm: [8.0, 8.5, 9.0, 9.5] as const,
  MinPoints: 0.25,
  MaxPoints: 100.0,
  DefaultPoints: 1.0,
  QuestionPresets: [10, 20, 30, 40, 50, 60] as const,
  ChoicePresets: [3, 4, 5] as const,
  ColumnPresets: [1, 2, 3] as const,
  PagePresets: [1, 2, 3, 4, 6, 8] as const,
  MinVersions: 2,
  MaxVersions: 26,
  DefaultVersionCount: 3,
  VersionPresets: [2, 3, 4, 5, 6] as const,
  MinCustomOptions: 2,
  MaxCustomOptions: 6,
  CustomOptionCounts: [2, 3, 4, 5, 6] as const,
} as const;

export const InputLimits = {
  MaxTitleLength: 80,
  MaxShortNameLength: 64,
  MaxCurriculumLength: 80,
  MaxExamTimeLength: 48,
  MaxCodeLength: 32,
  MaxNotesLength: 120,
  MaxQuestionPromptLength: 400,
  MaxOptionTextLength: 180,
  MaxTextAnswerLength: 120,
  MaxCustomOmrLabelLength: 40,
  MaxCustomTypeNameLength: 28,
  MaxPortDigits: 5,
  MaxPinDigits: 8,
} as const;

export const ScannerConfig = {
  BatchStabilityFramesRequired: 2,
  BatchCaptureCooldownMs: 1400,
  SingleReviewCooldownMs: 1200,
  BatchFlashBannerDurationMs: 1500,
  BatchSwapAbsentFramesRequired: 4,
  BatchSameSheetShiftThreshold: 0.14,
  BatchMaxMultiSelectPhotos: 40,
  DefaultOmrRenderWidthPx: 1400,
} as const;

export const ScoreThresholds = {
  Pass: 60,
  Amber: 50,
} as const;

export const HostConfig = {
  DefaultPort: 8080,
  MinPort: 1024,
  MaxPort: 65535,
  PortPresets: [8080, 8888, 9000] as const,
  MinPinLength: 4,
  MaxPinLength: 8,
} as const;
