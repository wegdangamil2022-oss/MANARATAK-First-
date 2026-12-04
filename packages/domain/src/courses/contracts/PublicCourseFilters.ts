import { CourseAccessType } from '../enums/CourseAccessType';
import { CourseOriginType } from '../enums/CourseOriginType';

export interface PublicCourseFilters {
  search?: string;
  accessType?: CourseAccessType;
  originType?: CourseOriginType;
  platformName?: string;
  category?: string;
  learningLanguage?: string;
  difficultyLevel?: string;
  isFreeCertificate?: boolean;
  taxonomyNodeId?: string;
  majorId?: string;
  cursor?: string;
  page?: number;
  limit?: number;
}

export interface PublicCourseFacetsDto {
  total: number;
  academicFields: Array<{ id: string; labelAr: string; labelEn: string; count: number }>;
  majors: Array<{ id: string; labelAr: string; labelEn: string; count: number }>;
  platforms: Array<{ value: string; count: number }>;
  languages: Array<{ value: string; count: number }>;
  levels: Array<{ value: string; count: number }>;
}
