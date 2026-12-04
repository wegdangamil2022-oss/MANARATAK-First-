import { describe, expect, it } from 'vitest';
import {
  cleanAdmissionDocuments,
  parseCountryDocumentItem,
  parseCountryNotableFields,
  resolveNotableFieldSearchQuery,
} from '../../src/features/public-template/components/CountryDetailModal';

describe('CountryDetailModal universal template helpers', () => {
  it('parses China notable fields into clickable tiles and a separate explanatory note', () => {
    const raw =
      'الهندسة والأتمتة والتصنيع، وعلوم الحاسوب والذكاء الاصطناعي، والطب والعلوم الصحية، والعلوم الطبيعية والزراعية، وإدارة الأعمال والاقتصاد، والفنون واللغات. تختلف البرامج المتاحة للطلاب الدوليين بحسب الجامعة والدرجة ولغة التدريس.';

    const parsed = parseCountryNotableFields(raw);
    expect(parsed.fields).toEqual([
      'الهندسة والأتمتة والتصنيع',
      'علوم الحاسوب والذكاء الاصطناعي',
      'الطب والعلوم الصحية',
      'العلوم الطبيعية والزراعية',
      'إدارة الأعمال والاقتصاد',
      'الفنون واللغات',
    ]);
    expect(parsed.note).toBe(
      'تختلف البرامج المتاحة للطلاب الدوليين بحسب الجامعة والدرجة ولغة التدريس.',
    );
  });

  it('parses Finland-style notable fields with markdown prefix cleanly', () => {
    const raw =
      '**مجالات جديرة بالفحص:** الهندسة الكهربائية والأتمتة، الهندسة الميكانيكية، أنظمة الطاقة، علوم الحاسوب. الأعمال الطبية والمهنية المنظمة تتطلب شروط لغة وترخيص خاصة.';
    const parsed = parseCountryNotableFields(raw);
    expect(parsed.fields).toEqual([
      'الهندسة الكهربائية والأتمتة',
      'الهندسة الميكانيكية',
      'أنظمة الطاقة',
      'علوم الحاسوب',
    ]);
    expect(parsed.note).toBe(
      'الأعمال الطبية والمهنية المنظمة تتطلب شروط لغة وترخيص خاصة.',
    );
  });

  it('extracts searchable head keywords for compound academic fields', () => {
    expect(resolveNotableFieldSearchQuery('الهندسة والأتمتة والتصنيع')).toBe('الهندسة');
    expect(resolveNotableFieldSearchQuery('علوم الحاسوب والذكاء الاصطناعي')).toBe('علوم الحاسوب');
    expect(resolveNotableFieldSearchQuery('الطب والعلوم الصحية')).toBe('الطب');
    expect(resolveNotableFieldSearchQuery('العلوم الطبيعية والزراعية')).toBe('العلوم');
    expect(resolveNotableFieldSearchQuery('إدارة الأعمال والاقتصاد')).toBe('إدارة الأعمال');
    expect(resolveNotableFieldSearchQuery('الفنون واللغات')).toBe('الفنون');
  });

  it('deduplicates trailing deadlines note from admission documents and splits titled items', () => {
    const deadline =
      'مواعيد القبول: لا توجد فترة تقديم واحدة لجميع الجامعات الصينية؛ تُراجع المواعيد الخاصة بالجامعة والمنحة وسنة الالتحاق.';
    const docs = [
      'إثبات لغة الدراسة: مثل HSK للبرامج الصينية، أو IELTS/TOEFL.',
      `مرفقات بحسب البرنامج: خطة دراسية أو بحثية. ${deadline}`,
    ];

    const cleaned = cleanAdmissionDocuments(docs, deadline);
    expect(cleaned).toEqual([
      'إثبات لغة الدراسة: مثل HSK للبرامج الصينية، أو IELTS/TOEFL.',
      'مرفقات بحسب البرنامج: خطة دراسية أو بحثية.',
    ]);

    expect(parseCountryDocumentItem(cleaned[0])).toEqual({
      title: 'إثبات لغة الدراسة',
      detail: 'مثل HSK للبرامج الصينية، أو IELTS/TOEFL.',
    });
    expect(
      parseCountryDocumentItem('جواز سفر ساري المفعول وفق شروط المؤسسة المستقبِلة.'),
    ).toEqual({
      detail: 'جواز سفر ساري المفعول وفق شروط المؤسسة المستقبِلة.',
    });
  });
});
