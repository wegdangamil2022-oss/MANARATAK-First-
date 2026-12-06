import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ar } from '../../../i18n/ar';
import { formatTranslation } from '../../../i18n/formatTranslation';
import { ServicesDirectoryPage } from './ServicesDirectoryPage';
import { ServiceDetail } from './ServiceDetail';
import { FeaturedServices } from './FeaturedServices';
import { UNIFIED_SERVICES_CATALOG, findUnifiedServiceByKey } from '../data/services';

vi.mock('../../../i18n/I18nProvider', () => ({
  useTranslation: () => ({
    language: 'ar',
    dir: 'rtl',
    isRTL: true,
    t: (key: string, values?: Record<string, string | number>) => {
      const dict = ar as Record<string, string>;
      return dict[key] ? formatTranslation(dict[key], values) : key;
    },
  }),
}));

describe('ServicesDirectoryPage and ServiceDetail official MANARATAK UI', () => {
  it('renders service directory cards with solid petrol icon + scholarship-scale title + heart in row 1 and no top badge strip', () => {
    const html = renderToStaticMarkup(
      <ServicesDirectoryPage
        services={UNIFIED_SERVICES_CATALOG}
        audience="student"
        initialDepartmentId="SCH"
        favoriteIds={['monthly-scholarship-subscription']}
        onToggleFavorite={() => {}}
        onSelectService={() => {}}
      />,
    );

    expect(html).toContain('الاشتراك الشهري في خدمات المنح');
    expect(html).toContain('bg-[#0E7C86] text-white');
    expect(html).toContain('text-[11.5px] sm:text-[12.5px] md:text-[14px] font-bold');
    expect(html).toContain('سعر الخدمة');
    expect(html).toContain('يُحدد لاحقاً');
    expect(html).not.toContain('aria-disabled="true"');
    expect(html).toContain('طلب الخدمة');
    expect(html).toContain('عرض التفاصيل');
    // Old redundant top bundle pill should no longer be rendered above titles
    expect(html).not.toContain('>باقة</span>');
    expect(html).not.toContain('style="');
  });

  it('renders redesigned ServiceDetail with curved hero SVG, -mt-3 floating body, 2x2 quick info grid, calm gold policy note, and active interactive CTA', () => {
    const service = findUnifiedServiceByKey('monthly-scholarship-subscription')!;
    expect(service).toBeDefined();

    const html = renderToStaticMarkup(
      <ServiceDetail
        service={service}
        allServices={UNIFIED_SERVICES_CATALOG}
        onBack={() => {}}
        isFavorite={true}
        onToggleFavorite={() => {}}
        onSelectService={() => {}}
        onOpenContext={() => {}}
      />,
    );

    expect(html).toContain('serviceHeroNavyRight');
    expect(html).toContain('M 0,0 L 500,0 L 500,92 Q 250,112 0,92 Z');
    expect(html).toContain('mn-detail-close');
    expect(html).toContain('bg-white/10 backdrop-blur-md border border-[#DFC276]/45');
    expect(html).toContain('-mt-3');
    expect(html).toContain('bg-[#DDEFF2]/75');
    expect(html).toContain('سعر الخدمة');
    expect(html).toContain('مدة التنفيذ');
    expect(html).toContain('آلية التنفيذ');
    expect(html).toContain('القسم التخصصي');
    expect(html).toContain('bg-[#F7EED5]');
    expect(html).toContain('border-[#DFC276]/60');
    expect(html).not.toContain('aria-disabled="true"');
    expect(html).toContain('طلب الخدمة');
    expect(html).not.toContain('style="');
  });

  it('renders homepage FeaturedServices with 2 tabs, exactly 4 title-only cards harmonized with tools/roadmap, and petrol navigation buttons', () => {
    const html = renderToStaticMarkup(
      <FeaturedServices
        services={UNIFIED_SERVICES_CATALOG}
        onViewAllClick={() => {}}
        onSelectService={() => {}}
      />,
    );

    const cardHeadingMatches = html.match(/<h4\b/g) ?? [];
    expect(cardHeadingMatches).toHaveLength(4);
    expect(html).toContain('خدمات طلابية');
    expect(html).toContain('أعمال وعامة');
    expect(html).not.toContain('سفر وسياحة');
    expect(html).toContain('التقديم على منحة دراسية واحدة');
    expect(html).toContain('text-[10.5px] sm:text-[11.5px] md:text-[12.5px] font-bold');
    // Short description under the title must be removed
    expect(html).not.toContain('إعداد وتدقيق وإرسال طلب منحة دراسية');
    // Petrol circular navigation button on the end of each card
    expect(html).toContain('rounded-full bg-[#0E7C86]');
    expect(html).not.toContain('style="');
  });
});
