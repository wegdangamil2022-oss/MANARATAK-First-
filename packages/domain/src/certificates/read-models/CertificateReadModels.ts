import { CertificateStatus } from '../enums/CertificateStatus';
import { CertificateType, CertificateValidityPolicy } from '../entities/Certificate';

/** Sanitized P14-owned private projection intended for authenticated P15 composition. */
export interface StudentCertificateReadModelDto {
  certificateId: string;
  publicId: string;
  serialNumber: string;
  verificationCode: string;
  verificationUrl: string;
  status: CertificateStatus;
  certificateType: CertificateType;
  achievementType: 'COURSE' | 'LEARNING_PATH';
  achievementId: string;
  achievementDisplayName: string;
  achievementDisplayNames?: { ar?: string; en?: string } | null;
  recipientDisplayName?: string | null;
  recipientDisplayNames?: { ar?: string; en?: string } | null;
  grade?: string | null;
  score?: number | null;
  issuedAt: Date;
  expiresAt?: Date | null;
  certificatePdfAssetId?: string | null;
  previewImageAssetId?: string | null;
}


/** Public, privacy-minimized P14 verification projection. Internal hashes, student IDs,
 * signing-key references and administrative revocation reasons are deliberately omitted. */
export interface PublicCertificateVerificationDto {
  issuerAffiliation?:import('../contracts/ICertificateAffiliationReadGateway').CertificateCurrentAffiliation;
  lifecycleStatus?: CertificateStatus;
  temporalStatus?: 'CURRENT' | 'EXPIRED';
  verificationFailure?: 'INTEGRITY_INVALID' | 'REVALIDATION_REQUIRED';
  publicId: string;
  serialNumber: string;
  verificationCode: string;
  verificationUrl?: string | null;
  status: CertificateStatus;
  certificateType?: CertificateType;
  recipientDisplayName?: string | null;
  recipientDisplayNames?: { ar?: string; en?: string } | null;
  achievementType?: 'COURSE' | 'LEARNING_PATH';
  achievementDisplayName?: string;
  achievementDisplayNames?: { ar?: string; en?: string } | null;
  courseDisplayName?: string | null;
  learningPathDisplayName?: string | null;
  completedAt?: Date;
  issuedAt?: Date;
  expiresAt?: Date | null;
  validityPolicy?: CertificateValidityPolicy;
  issuerName?: string;
  grade?: string | null;
  score?: number | null;
  skills: string[];
  competencies: string[];
  templateVersion?: string;
  revokedAt?: Date | null;
  isValid: boolean;
  integrityVerified: boolean;
}
