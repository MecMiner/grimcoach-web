import { CanonicalEmotion, ParticipantAgeGroup, TargetUsage } from './expressions';

export interface VideoContributionPayload {
  selectedEmotion: CanonicalEmotion;
  videoFile: File | null;
  consentGiven: boolean;
  participantAgeGroup: ParticipantAgeGroup;
  targetUsage: TargetUsage[];
  notes?: string;
}

export interface ConsentAuditRecord {
  id: string;
  consentVersion: string;
  agreedAt: string;
  ipHash?: string;
  userAgent: string;
  videoChecksum: string;
  selectedEmotion: CanonicalEmotion;
}

export type ContributionStep = 'select_emotion' | 'upload_video' | 'consent' | 'review' | 'success';
