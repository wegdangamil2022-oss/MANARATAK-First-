import {
  CertificateVerificationDto,
  PublicCertificateVerificationDto,
  ICertificateRepository,
  StudentCertificateReadModelDto,
} from '@manaratak/domain';
import { CertificateUseCases } from './CertificateUseCases';

/**
 * Composition-only P14 read boundary. It deliberately exposes sanitized read
 * DTOs and delegates verification truth to CertificateUseCases.
 */
export class CertificateReadModelService {
  constructor(
    private readonly repository: ICertificateRepository,
    private readonly certificates: CertificateUseCases,
    private readonly affiliations?:import('@manaratak/domain').ICertificateAffiliationReadGateway,
  ) {}

  public async listForStudent(studentReferenceId: string, cursor?:string, pageSize=50): Promise<StudentCertificateReadModelDto[]> {
    if (!studentReferenceId.trim()) throw new Error('CERTIFICATE_STUDENT_REFERENCE_REQUIRED');
    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 51) throw new Error('STUDENT_OWNER_READ_LIMIT_INVALID');
    const rows = await this.repository.listByStudent(studentReferenceId.trim(),1,pageSize,cursor);
    return rows.map((row) => {
      const signedEnvelope = row.metadata?.signedEnvelope as
        | {
            recipientDisplayNames?: { ar?: string; en?: string };
            achievement?: { displayNames?: { ar?: string; en?: string } };
          }
        | undefined;
      return {
        certificateId: row.id,
        publicId: row.publicId,
        serialNumber: row.serialNumber,
        verificationCode: row.verificationCode,
        verificationUrl: row.verificationUrl,
        status: row.status === 'ACTIVE' && row.expiresAt && new Date(row.expiresAt) <= new Date() ? 'EXPIRED' as import('@manaratak/domain').CertificateStatus : row.status,
        certificateType: row.certificateType,
        achievementType: row.achievementType,
        achievementId: row.achievementId,
        achievementDisplayName: row.achievementDisplayName,
        achievementDisplayNames: signedEnvelope?.achievement?.displayNames ?? null,
        recipientDisplayName: row.recipientDisplayName ?? null,
        recipientDisplayNames:
          signedEnvelope?.recipientDisplayNames ??
          (row.metadata?.recipientDisplayNames as { ar?: string; en?: string } | null | undefined) ??
          null,
        grade: row.grade ?? null,
        score: row.score ?? null,
        issuedAt: row.issuedAt,
        expiresAt: row.expiresAt,
        certificatePdfAssetId: row.certificatePdfAssetId,
        previewImageAssetId: row.previewImageAssetId,
      };
    });
  }

  public deliveryArtifact(id: string, kind: 'pdf' | 'preview', ownerId: string) { return this.certificates.deliveryArtifact(id, kind, ownerId); }

  public async courseCompletionStatus(studentId:string,courseId:string,completionId:string){
    const row=await this.repository.findBySourceCompletionId(completionId);
    if(!row)return{status:'NOT_ISSUED' as const,certificateId:null,pdfAvailable:false,certificate:null};
    if(row.studentReferenceId!==studentId||row.achievementType!=='COURSE'||row.achievementId!==courseId)throw Error('CERTIFICATE_STUDENT_OWNER_MISMATCH');
    const status=row.status==='ACTIVE'&&row.expiresAt&&new Date(row.expiresAt)<=new Date()?'EXPIRED':row.status;
    const signedEnvelope = row.metadata?.signedEnvelope as
      | {
          recipientDisplayNames?: { ar?: string; en?: string };
          achievement?: { displayNames?: { ar?: string; en?: string } };
        }
      | undefined;
    return{
      status,
      certificateId:row.id,
      pdfAvailable:status==='ACTIVE'&&Boolean(row.certificatePdfAssetId),
      certificate: {
        certificateId: row.id,
        publicId: row.publicId,
        serialNumber: row.serialNumber,
        verificationCode: row.verificationCode,
        verificationUrl: row.verificationUrl,
        status,
        recipientDisplayName: row.recipientDisplayName ?? null,
        recipientDisplayNames:
          signedEnvelope?.recipientDisplayNames ??
          (row.metadata?.recipientDisplayNames as { ar?: string; en?: string } | null | undefined) ??
          null,
        achievementDisplayName: row.achievementDisplayName,
        achievementDisplayNames: signedEnvelope?.achievement?.displayNames ?? null,
        grade: row.grade ?? null,
        score: row.score ?? null,
        issuedAt: row.issuedAt,
        certificatePdfAssetId: row.certificatePdfAssetId ?? null,
        previewImageAssetId: row.previewImageAssetId ?? null,
      },
    };
  }

  public async verifyPublic(verificationCode: string): Promise<PublicCertificateVerificationDto> {
    const row: CertificateVerificationDto = await this.certificates.verifyByCode(verificationCode);
    if (!row.integrityVerified) return {publicId:row.publicId,serialNumber:row.serialNumber,verificationCode:row.verificationCode,status:row.status,lifecycleStatus:row.lifecycleStatus,temporalStatus:row.temporalStatus,verificationFailure:'INTEGRITY_INVALID',isValid:false,integrityVerified:false,skills:[],competencies:[]};
    return {
      lifecycleStatus: row.lifecycleStatus, temporalStatus: row.temporalStatus, verificationFailure: row.verificationFailure,
      publicId: row.publicId,
      serialNumber: row.serialNumber,
      verificationCode: row.verificationCode,
      verificationUrl: row.verificationUrl,
      status: row.status === 'ACTIVE' && row.expiresAt && new Date(row.expiresAt) <= new Date() ? 'EXPIRED' as import('@manaratak/domain').CertificateStatus : row.status,
      certificateType: row.certificateType,
      recipientDisplayName: row.recipientDisplayName,
      recipientDisplayNames: row.recipientDisplayNames ?? null,
      achievementType: row.achievementType,
      achievementDisplayName: row.achievementDisplayName,
      achievementDisplayNames: row.achievementDisplayNames ?? null,
      courseDisplayName: row.courseDisplayName,
      learningPathDisplayName: row.learningPathDisplayName,
      completedAt: row.completedAt,
      issuedAt: row.issuedAt,
      expiresAt: row.expiresAt,
      validityPolicy: row.validityPolicy,
      issuerName: row.issuerName,
      ...(this.affiliations?{issuerAffiliation:await this.affiliations.resolve(row.issuerId,row.issuerType,row.issuerAffiliationSnapshot)}:{}),
      grade: row.grade,
      score: row.score ?? null,
      skills: [...(row.skills ?? [])],
      competencies: [...(row.competencies ?? [])],
      templateVersion: row.templateVersion,
      revokedAt: row.revokedAt,
      isValid: row.isValid,
      integrityVerified: row.integrityVerified,
    };
  }
}
