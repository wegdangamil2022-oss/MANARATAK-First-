import { describe, expect, it } from 'vitest';
import {
  UNIFIED_SERVICE_CATALOG_REGISTRY,
  findUnifiedServiceRegistryEntry,
} from '@manaratak/shared';
import {
  SERVICE_DEPARTMENTS,
  SERVICE_SECTORS,
  UNIFIED_SERVICES_CATALOG,
  findUnifiedServiceByKey,
  getDepartmentsBySector,
  getFeaturedServicesForSector,
  getRelatedUnifiedServices,
  getServicesBySector,
  mergeCatalogWithLiveServices,
} from './index';

describe('MANARATAK Unified Services Catalog V5.0', () => {
  it('contains all 3 sectors, 23 departments, and 166 PM-audited services', () => {
    expect(SERVICE_SECTORS.map((s) => s.id)).toEqual(['student', 'general', 'travel']);
    expect(SERVICE_DEPARTMENTS).toHaveLength(23);
    expect(getDepartmentsBySector('student')).toHaveLength(11);
    expect(getDepartmentsBySector('general')).toHaveLength(6);
    expect(getDepartmentsBySector('travel')).toHaveLength(6);

    expect(getServicesBySector('student')).toHaveLength(95);
    expect(getServicesBySector('general')).toHaveLength(38);
    expect(getServicesBySector('travel')).toHaveLength(33);
    expect(UNIFIED_SERVICES_CATALOG).toHaveLength(166);
  });

  it('guarantees zero duplicate IDs, slugs, or service codes', () => {
    const ids = new Set<string>();
    const slugs = new Set<string>();
    const codes = new Set<string>();

    for (const service of UNIFIED_SERVICES_CATALOG) {
      expect(ids.has(service.id), `Duplicate id: ${service.id}`).toBe(false);
      expect(slugs.has(service.slug), `Duplicate slug: ${service.slug}`).toBe(false);
      expect(service.code).toBeTruthy();
      expect(codes.has(service.code!), `Duplicate code: ${service.code}`).toBe(false);

      ids.add(service.id);
      slugs.add(service.slug);
      codes.add(service.code!);
    }
  });

  it('links every service to a valid department within the same sector with rich customer-ready copy', () => {
    const deptMap = new Map(SERVICE_DEPARTMENTS.map((dept) => [dept.id, dept]));

    for (const service of UNIFIED_SERVICES_CATALOG) {
      const dept = deptMap.get(service.departmentId ?? '');
      expect(dept, `Invalid departmentId ${service.departmentId} on ${service.code}`).toBeDefined();
      expect(dept?.sector).toBe(service.audience);
      expect(service.title.trim().length).toBeGreaterThan(5);
      expect(service.shortDescription.trim().length).toBeGreaterThan(15);
      expect(service.description.trim().length).toBeGreaterThan(30);
      expect(service.includes.length).toBeGreaterThanOrEqual(2);
      expect(service.excludes.length).toBeGreaterThanOrEqual(1);
      expect(service.requirements.length).toBeGreaterThanOrEqual(1);
      expect(service.deliverables?.length ?? 0).toBeGreaterThanOrEqual(1);
      expect(service.steps?.length ?? 0).toBeGreaterThanOrEqual(2);
      expect(service.faqs.length).toBeGreaterThanOrEqual(1);

      // Ensure zero raw ChatGPT internal-spec boilerplate leaked into customer copy
      const combinedText = `${service.title} ${service.shortDescription} ${service.description} ${service.priceLabel}`;
      expect(combinedText).not.toContain('غير معتمدين');
      expect(combinedText).not.toContain('مسودة مواصفات');
    }
  });

  it('resolves related services and featured previews cleanly across all 3 sectors', () => {
    const sch01 = findUnifiedServiceByKey('SCH-01');
    expect(sch01?.slug).toBe('single-scholarship-application');
    expect(getRelatedUnifiedServices(sch01!).length).toBeGreaterThanOrEqual(2);

    const bus01 = findUnifiedServiceByKey('BUS-01');
    expect(bus01?.audience).toBe('general');
    expect(bus01?.departmentId).toBe('BUS');

    const pkg01 = findUnifiedServiceByKey('PKG-01');
    expect(pkg01?.audience).toBe('travel');

    expect(getFeaturedServicesForSector('student', 6)).toHaveLength(6);
    expect(getFeaturedServicesForSector('general', 6)).toHaveLength(6);
    expect(getFeaturedServicesForSector('travel', 6)).toHaveLength(6);
  });

  it('merges future live API services cleanly without dropping static V5.0 entries', () => {
    expect(mergeCatalogWithLiveServices([])).toHaveLength(166);

    const override = {
      ...UNIFIED_SERVICES_CATALOG[0],
      title: 'تحديث حي من قاعدة البيانات',
    };
    const merged = mergeCatalogWithLiveServices([override]);
    expect(merged).toHaveLength(166);
    expect(merged.find((item) => item.slug === override.slug)?.title).toBe(
      'تحديث حي من قاعدة البيانات',
    );
  });

  it('maintains 1-to-1 parity with @manaratak/shared UNIFIED_SERVICE_CATALOG_REGISTRY for backend saved-item hydration', () => {
    expect(UNIFIED_SERVICE_CATALOG_REGISTRY).toHaveLength(UNIFIED_SERVICES_CATALOG.length);
    for (const service of UNIFIED_SERVICES_CATALOG) {
      const reg = findUnifiedServiceRegistryEntry(service.slug);
      expect(reg, `Missing shared registry entry for ${service.slug}`).toBeDefined();
      expect(reg?.code).toBe(service.code);
      expect(reg?.title).toBe(service.title);
      expect(findUnifiedServiceRegistryEntry(service.code)).toEqual(reg);
    }
  });
});
