import type { Service, ServiceAudience } from '../../types';
import {
  SERVICE_DEPARTMENTS,
  SERVICE_SECTORS,
  type ServiceDepartmentMeta,
  type ServiceSectorMeta,
} from './catalogTypes';
import { STUDENT_CORE_SERVICES_V5 } from './studentCoreServicesV5';
import { STUDENT_LOGISTICS_SERVICES_V5 } from './studentLogisticsServicesV5';
import { GENERAL_BUSINESS_SERVICES_V5 } from './generalBusinessServicesV5';
import { TRAVEL_TOURISM_SERVICES_V5 } from './travelTourismServicesV5';

export { SERVICE_SECTORS, SERVICE_DEPARTMENTS };
export type { ServiceSectorMeta, ServiceDepartmentMeta };

export const STUDENT_SERVICES_V5: Service[] = [
  ...STUDENT_CORE_SERVICES_V5,
  ...STUDENT_LOGISTICS_SERVICES_V5,
];

export const UNIFIED_SERVICES_CATALOG: Service[] = [
  ...STUDENT_SERVICES_V5,
  ...GENERAL_BUSINESS_SERVICES_V5,
  ...TRAVEL_TOURISM_SERVICES_V5,
];

export function getSectorMeta(sector: ServiceAudience): ServiceSectorMeta {
  return SERVICE_SECTORS.find((item) => item.id === sector) ?? SERVICE_SECTORS[0];
}

export function getDepartmentsBySector(sector: ServiceAudience): ServiceDepartmentMeta[] {
  return SERVICE_DEPARTMENTS.filter((dept) => dept.sector === sector).sort(
    (a, b) => a.order - b.order,
  );
}

export function getServicesBySector(
  sector: ServiceAudience,
  source: Service[] = UNIFIED_SERVICES_CATALOG,
): Service[] {
  return source.filter((service) => service.audience === sector);
}

export function findUnifiedServiceByKey(
  key: string,
  source: Service[] = UNIFIED_SERVICES_CATALOG,
): Service | undefined {
  const normalized = key.trim().toLowerCase();
  if (!normalized) return undefined;
  return source.find(
    (item) =>
      item.id.toLowerCase() === normalized ||
      item.slug.toLowerCase() === normalized ||
      (item.code && item.code.toLowerCase() === normalized),
  );
}

export function getRelatedUnifiedServices(
  service: Service,
  source: Service[] = UNIFIED_SERVICES_CATALOG,
): Service[] {
  const codes = service.relatedServiceCodes ?? [];
  const matched: Service[] = [];
  for (const code of codes) {
    const found = source.find(
      (candidate) =>
        candidate.id !== service.id &&
        candidate.code?.toLowerCase() === code.toLowerCase(),
    );
    if (found) matched.push(found);
  }
  if (matched.length >= 3) return matched.slice(0, 4);

  const sameDept = source.filter(
    (candidate) =>
      candidate.id !== service.id &&
      candidate.audience === service.audience &&
      candidate.departmentId === service.departmentId &&
      !matched.some((existing) => existing.id === candidate.id),
  );
  return [...matched, ...sameDept].slice(0, 4);
}

export function getFeaturedServicesForSector(
  sector: ServiceAudience,
  limit = 6,
  source: Service[] = UNIFIED_SERVICES_CATALOG,
): Service[] {
  const sectorServices = getServicesBySector(sector, source);
  const popular = sectorServices.filter((item) => item.isPopular);
  const bundles = sectorServices.filter((item) => item.isBundle && !item.isPopular);
  const rest = sectorServices.filter((item) => !item.isPopular && !item.isBundle);
  return [...popular, ...bundles, ...rest].slice(0, limit);
}

/**
 * Merges live owner-API services (when published later) with our audited V5.0 storefront catalog.
 * Live services with matching slug override static catalog entries; otherwise all V5.0 entries stay available.
 */
export function mergeCatalogWithLiveServices(liveServices: Service[]): Service[] {
  if (!liveServices || liveServices.length === 0) {
    return UNIFIED_SERVICES_CATALOG;
  }
  const bySlug = new Map<string, Service>();
  for (const item of UNIFIED_SERVICES_CATALOG) {
    bySlug.set(item.slug, item);
  }
  for (const live of liveServices) {
    bySlug.set(live.slug || live.id, live);
  }
  return Array.from(bySlug.values());
}
