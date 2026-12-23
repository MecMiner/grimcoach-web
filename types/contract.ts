import {
  CanonicalEmotion,
  ContractIntensity,
  DifficultyLevel,
  ParticipantAgeGroup,
  PyFeatIntensityLabel,
  ReviewStatus,
  TargetUsage,
} from './expressions';

// ==========================================
// CONTRATO SEÇÃO 9 — grimcoach-media-api
// ==========================================

export interface HeadPoseInfo {
  pitch?: number | null;
  yaw?: number | null;
  roll?: number | null;
}

export interface FacsValidationInfo {
  engine: string;
  validatedByMediaPipe: boolean;
  validatedByPyFeat: boolean;
  dominantEmotion: string;
  dominantEmotionPt: string;
  confidence: number;
  intensityScore: number;
  auPeak: string;
  deltaAuPeak: number;
  sharpnessScore: number;
  headPose?: HeadPoseInfo | null;
  frame: number;
  secondInVideo: number;
}

export interface CaptureContractItem {
  captureId: string;
  sessionId: string;
  mediaType: 'image' | 'video';
  emotionLabel: CanonicalEmotion | string;
  difficultyLevel: DifficultyLevel;
  intensity: ContractIntensity;
  intensityLabel: PyFeatIntensityLabel;
  consentSigned: boolean;
  participantCode: string;
  participantAgeGroup: ParticipantAgeGroup | string;
  fileUrl: string;
  thumbnailUrl?: string | null;
  storageKey: string;
  thumbnailStorageKey?: string | null;
  mimeType: string;
  sha256: string;
  sizeBytes: number;
  version: number;
  facsValidation: FacsValidationInfo;
  reviewStatus: ReviewStatus;
  approvedForApp: boolean;
  targetUsage: TargetUsage[];
  createdAt: string;
  updatedAt: string;
}

export interface CaptureListResponse {
  contractVersion: string;
  total: number;
  limit: number;
  offset: number;
  items: CaptureContractItem[];
}

export interface VideoSubmissionResponse {
  status: string;
  email: string;
  session_id: string;
  access_key: string;
  participant_code: string;
  status_url: string;
}

export type JobProcessingStatus =
  | 'na_fila'
  | 'processando'
  | 'concluido'
  | 'rejeitado'
  | 'erro'
  | 'desconhecido';

export interface JobStatusResponse {
  session_id: string;
  participant_code: string;
  selected_emotion: string;
  status_processamento: JobProcessingStatus | string;
  status_avaliacao: string;
  total_faces_salvas: number;
  motivo_rejeicao?: string | null;
  erro_detalhe?: string | null;
  video_url?: string | null;
  video_file_hash?: string | null;
  video_fps?: number | null;
  criado_em?: string | null;
  processado_em?: string | null;
}

export interface VolunteerReviewPayload {
  reviewer_role: 'volunteer';
  approved: boolean;
  rating?: number;
  note?: string;
  active?: boolean;
}

export interface SpecialistReviewPayload {
  reviewer_role: 'specialist';
  approved: boolean;
  reviewer_name?: string;
  note?: string;
  validated_emotion?: CanonicalEmotion;
  validated_level?: DifficultyLevel;
  target_usage?: TargetUsage[];
  active?: boolean;
}

export type ReviewUpdatePayload = VolunteerReviewPayload | SpecialistReviewPayload;

export interface MediaHealthResponse {
  status: 'online' | 'degraded' | string;
  service: string;
  contractVersion: string;
  mongoConnected: boolean;
  detectorLoaded: boolean;
  device: string;
  queuePending: number;
  horario: string;
}

// ==========================================
// CONTRATO SEÇÃO 2 — grimcoach-api (Auth)
// ==========================================

export type AuthRole = 'parent' | 'specialist' | 'admin';

export interface LinkedChildProfile {
  id: string;
  accessCode: string;
  name: string;
  nickname: string;
  avatarIcon: string;
}

export interface AuthGuardian {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
  institution?: string;
}

export interface AuthLoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  guardian: AuthGuardian;
  linkedProfiles: LinkedChildProfile[];
}

export interface WebSessionUser {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
  institution?: string;
  linkedProfiles: LinkedChildProfile[];
  authSource: 'main_api';
  issuedAt: number; // epoch ms
  lastActivityAt: number; // epoch ms
  idleTimeoutMs: number; // duração máxima sem atividade
  expiresAt: number; // epoch ms (expiração absoluta)
}

// ==========================================
// CONTRATO SEÇÕES 3, 5 E 6 — Perfis, Pré/Pós-teste e Sessões
// ==========================================

export interface RecognitionTrial {
  trialNumber: number;
  taskType: 'compare' | 'identify' | 'impostor' | 'video_identify' | 'video_compare' | string;
  assetIds?: string[];
  videoAssetId?: string | null;
  videoReplaysCount?: number;
  targetEmotion: string;
  selectedEmotion: string;
  options?: string[];
  isCorrect: boolean;
  reactionTimeMs: number;
}

export interface ProductionTrial {
  trialNumber: number;
  taskType: 'camera_imitate' | 'video_imitate' | string;
  videoAssetId?: string | null;
  targetEmotion: string;
  success: boolean;
  skipped: boolean;
  reactionTimeMs: number;
  peakConfidence: number;
}

export interface ClinicalAssessmentResult {
  clientEventId?: string;
  profileId?: string;
  protocolVersion: number;
  mode: 'pre_test' | 'post_test';
  startedAt: string;
  finishedAt: string;
  totalDurationSeconds: number;
  recognitionHits: number;
  recognitionTotal: number;
  recognitionAccuracyPct: number;
  avgRecognitionTimeMs: number;
  productionHits: number;
  productionTotal: number;
  productionAccuracyPct: number;
  avgProductionTimeMs: number;
  overallAccuracyPct: number;
  recognitionTrials?: RecognitionTrial[];
  productionTrials?: ProductionTrial[];
}

export interface SessionSummaryItem {
  id?: string;
  clientEventId?: string;
  phaseId: number;
  phaseKey: string;
  level: string;
  pointsEarned: number;
  starsEarned: number;
  starsRating: number;
  accuracyPercentage: number;
  totalTimeSeconds: number;
  averageReactionTimeSeconds?: number;
  totalHits?: number;
  totalErrors?: number;
  finishedAt: string;
}

export interface ChildProfileData {
  schemaVersion: number;
  id: string;
  guardianId: string;
  name: string;
  nickname: string;
  birthDate?: string;
  accessCode: string;
  createdAt: string;
  updatedAt: string;
  lastSyncedAt: string | null;
  avatarIcon: string;
  stars: number;
  score: number;
  weeklyScore: number;
  weekKey: string;
  playerLevel: number;
  totalSessionsPlayed: number;
  playedPhaseIds: number[];
  phaseStars: Record<string, number>;
  claimedMissionIds: string[];
  hasCustomizedMascot: boolean;
  phase10Config: {
    unlockMinPoints: number;
    unlockMinDaysSincePreTest: number;
    unlockedByServer: boolean;
  };
  preTestResult: ClinicalAssessmentResult | null;
  postTestResult: ClinicalAssessmentResult | null;
  sessionHistory: SessionSummaryItem[];
}

