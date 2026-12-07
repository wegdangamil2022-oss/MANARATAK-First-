import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CertificateRenderInput } from '@manaratak/domain';
import {
  populateOfficialCertificateTemplate,
  renderOfficialCertificateHtml,
  type OfficialCertificateInput,
} from '@manaratak/shared';

function resolveDefaultTemplatePath(): string {
  const candidates = [
    resolve(process.cwd(), 'assets/certificate/manaratak_certificate_template.html'),
  ];
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    candidates.push(
      resolve(here, '../../../../assets/certificate/manaratak_certificate_template.html'),
      resolve(here, '../../../../../assets/certificate/manaratak_certificate_template.html'),
    );
  } catch {
    // Ignore when bundled in non-ESM CJS contexts without import.meta.url
  }
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

export interface OfficialHtmlCertificateRendererOptions {
  /** Override path to the clean HTML certificate template file. */
  templatePath?: string;
  /** Default relative or absolute base URL for extracted fonts & SVG emblems. */
  defaultAssetBaseUrl?: string;
}

/**
 * Node.js renderer that binds live MANARATAK certificate records directly onto the
 * lightweight extracted HTML template (`assets/certificate/manaratak_certificate_template.html`).
 */
export class OfficialHtmlCertificateRenderer {
  private readonly templatePath: string;
  private readonly defaultAssetBaseUrl: string;
  private cachedTemplate: string | null = null;

  constructor(options: OfficialHtmlCertificateRendererOptions = {}) {
    this.templatePath = options.templatePath ?? resolveDefaultTemplatePath();
    this.defaultAssetBaseUrl = options.defaultAssetBaseUrl ?? './';
  }

  public async loadTemplate(): Promise<string> {
    if (this.cachedTemplate) return this.cachedTemplate;
    if (existsSync(this.templatePath)) {
      this.cachedTemplate = await readFile(this.templatePath, 'utf8');
      return this.cachedTemplate;
    }
    return renderOfficialCertificateHtml({ assetBaseUrl: this.defaultAssetBaseUrl });
  }

  public async renderFromData(input: OfficialCertificateInput): Promise<string> {
    const template = await this.loadTemplate();
    return populateOfficialCertificateTemplate(template, {
      ...input,
      assetBaseUrl: input.assetBaseUrl ?? this.defaultAssetBaseUrl,
    });
  }

  public async renderFromCertificateInput(
    input: CertificateRenderInput,
    options: { assetBaseUrl?: string; signatureUrl?: string | null } = {},
  ): Promise<string> {
    const signedEnvelope = input.certificate.metadata?.signedEnvelope as
      | {
          recipient?: { displayNames?: { ar?: string; en?: string } };
          achievement?: { displayNames?: { ar?: string; en?: string } };
        }
      | undefined;

    return this.renderFromData({
      studentName: input.certificate.recipientDisplayName ?? '',
      studentNameAr: signedEnvelope?.recipient?.displayNames?.ar,
      studentNameEn: signedEnvelope?.recipient?.displayNames?.en,
      courseName: input.certificate.achievementDisplayName,
      courseNameAr: signedEnvelope?.achievement?.displayNames?.ar,
      courseNameEn: signedEnvelope?.achievement?.displayNames?.en,
      issueDate: input.certificate.issuedAt,
      certificateNumber: input.certificate.serialNumber,
      verificationUrl: input.certificate.verificationUrl,
      titleAr: input.templateVersion.titleAr,
      titleEn: input.templateVersion.titleEn,
      bodyAr: input.templateVersion.bodyAr,
      bodyEn: input.templateVersion.bodyEn,
      signatoryNameAr: input.templateVersion.signatoryNameAr,
      signatoryNameEn: input.templateVersion.signatoryNameEn,
      signatureUrl: options.signatureUrl,
      assetBaseUrl: options.assetBaseUrl ?? this.defaultAssetBaseUrl,
    });
  }
}
