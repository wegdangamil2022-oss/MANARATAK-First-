import React, { useState } from 'react';
import type { Exam } from '../types';

export interface CanonicalExamMeta {
  cardTitle: string;
  fullName?: string;
  languageLabelAr?: string;
  scoreLabel?: string;
  validityLabelAr?: string;
  countriesAr?: string[];
}

/**
 * Canonical concise international display names, authentic language labels,
 * score scale labels, certificate validity, and country mappings for all
 * published English (42) and Non-English (60) international exams.
 */
const CANONICAL_EXAM_META: Record<string, CanonicalExamMeta> = {
  // ===== 42 ENGLISH LANGUAGE EXAMS =====
  'ielts': { cardTitle: 'IELTS', fullName: 'International English Language Testing System', validityLabelAr: 'سنتان' },
  'toefl-ibt': { cardTitle: 'TOEFL iBT', fullName: 'Test of English as a Foreign Language (iBT)', validityLabelAr: 'سنتان' },
  'toefl-itp': { cardTitle: 'TOEFL ITP', fullName: 'Institutional Testing Program · ETS', validityLabelAr: 'سنتان' },
  'toefl-junior': { cardTitle: 'TOEFL Junior', fullName: 'TOEFL Junior Standard & Comprehensive · ETS', validityLabelAr: 'سنتان' },
  'toefl-primary': { cardTitle: 'TOEFL Primary', fullName: 'TOEFL Primary English Assessment · ETS', validityLabelAr: 'سنتان' },
  'toefl-essentials': { cardTitle: 'TOEFL Essentials', fullName: 'TOEFL Essentials · ETS', validityLabelAr: 'سنتان' },
  'toeic': { cardTitle: 'TOEIC', fullName: 'Test of English for International Communication · ETS', validityLabelAr: 'سنتان' },
  'duolingo-english-test': { cardTitle: 'Duolingo English Test', fullName: 'Duolingo English Test (DET)', validityLabelAr: 'سنتان' },
  'pte-academic': { cardTitle: 'PTE Academic', fullName: 'Pearson Test of English Academic', validityLabelAr: 'سنتان' },
  'pte-core': { cardTitle: 'PTE Core', fullName: 'Pearson Test of English Core', validityLabelAr: 'سنتان' },
  'pearson-english-international-certificate': { cardTitle: 'PEIC', fullName: 'Pearson English International Certificate', validityLabelAr: 'صلاحية دائمة' },
  'versant-english-tests': { cardTitle: 'Versant English', fullName: 'Versant English Tests by Pearson', validityLabelAr: 'حسب الجهة' },
  'cambridge-english-qualifications': { cardTitle: 'Cambridge English', fullName: 'Cambridge English Qualifications', validityLabelAr: 'صلاحية دائمة' },
  'cambridge-english-skills-test': { cardTitle: 'Cambridge English Skills', fullName: 'Cambridge English Skills Test', validityLabelAr: 'حسب الجهة' },
  'linguaskill': { cardTitle: 'Linguaskill', fullName: 'Cambridge Linguaskill', validityLabelAr: 'حسب الجهة' },
  'oxford-test-of-english': { cardTitle: 'Oxford Test of English', fullName: 'Oxford University Press', validityLabelAr: 'صلاحية دائمة' },
  'oxford-ellt': { cardTitle: 'Oxford ELLT', fullName: 'Oxford English Language Level Test', validityLabelAr: 'سنتان' },
  'oet': { cardTitle: 'OET', fullName: 'Occupational English Test (Healthcare)', validityLabelAr: 'سنتان' },
  'celpip': { cardTitle: 'CELPIP', fullName: 'Canadian English Language Proficiency Index Program', validityLabelAr: 'سنتان' },
  'cael': { cardTitle: 'CAEL', fullName: 'Canadian Academic English Language Test', validityLabelAr: 'سنتان' },
  'languagecert-academic': { cardTitle: 'LanguageCert Academic', fullName: 'LANGUAGECERT Academic · PeopleCert', validityLabelAr: 'سنتان' },
  'languagecert-international-esol': { cardTitle: 'LanguageCert ESOL', fullName: 'LANGUAGECERT International ESOL', validityLabelAr: 'صلاحية دائمة' },
  'languagecert-general': { cardTitle: 'LanguageCert General', fullName: 'LANGUAGECERT General', validityLabelAr: 'سنتان' },
  'languagecert-lte': { cardTitle: 'LanguageCert LTE', fullName: 'LANGUAGECERT Test of English (LTE)', validityLabelAr: 'صلاحية دائمة' },
  'aptis-esol': { cardTitle: 'Aptis ESOL', fullName: 'British Council Aptis ESOL', validityLabelAr: 'حسب الجهة' },
  'englishscore': { cardTitle: 'EnglishScore', fullName: 'British Council EnglishScore', validityLabelAr: 'سنتان' },
  'trinity-ise-gese': { cardTitle: 'Trinity ISE & GESE', fullName: 'Trinity College London English Exams', validityLabelAr: 'صلاحية دائمة' },
  'itep-academic': { cardTitle: 'iTEP Academic', fullName: 'International Test of English Proficiency', validityLabelAr: 'سنتان' },
  'michigan-english-test-met': { cardTitle: 'Michigan MET', fullName: 'Michigan English Test', validityLabelAr: 'سنتان' },
  'met-go': { cardTitle: 'MET Go!', fullName: 'Michigan English Test for Young Learners', validityLabelAr: 'حسب الجهة' },
  'michigan-ecpe': { cardTitle: 'Michigan ECPE', fullName: 'Certificate of Proficiency in English', validityLabelAr: 'صلاحية دائمة' },
  'michigan-ecce': { cardTitle: 'Michigan ECCE', fullName: 'Certificate of Competency in English', validityLabelAr: 'صلاحية دائمة' },
  'step': { cardTitle: 'STEP', fullName: 'Standardized Test of English Proficiency · ETEC', validityLabelAr: '3 سنوات', countriesAr: ['السعودية'] },
  'ept-saudi': { cardTitle: 'EPT', fullName: 'English Placement Test · ETEC (Qiyas)', validityLabelAr: 'حسب الجامعة', countriesAr: ['السعودية'] },
  'eiken': { cardTitle: 'EIKEN', fullName: 'Test in Practical English Proficiency', validityLabelAr: 'صلاحية دائمة', countriesAr: ['اليابان'] },
  'gtec-japan': { cardTitle: 'GTEC', fullName: 'Global Test of English Communication · Benesse', validityLabelAr: 'سنتان', countriesAr: ['اليابان'] },
  'teap-japan': { cardTitle: 'TEAP', fullName: 'Test of English for Academic Purposes', validityLabelAr: 'سنتان', countriesAr: ['اليابان'] },
  'ef-set': { cardTitle: 'EF SET', fullName: 'EF Standard English Test', validityLabelAr: 'صلاحية دائمة' },
  'skills-for-english': { cardTitle: 'Skills for English', fullName: 'PSI & SQA English Test', validityLabelAr: 'سنتان' },
  'ielca': { cardTitle: 'IELCA', fullName: 'International English Language Competency Assessment', validityLabelAr: 'سنتان' },
  'tie': { cardTitle: 'TIE', fullName: 'Test of Interactive English · LPEI', validityLabelAr: 'حسب الجهة' },
  'etapp': { cardTitle: 'ETAPP', fullName: 'English Test for Academic & Professional Purposes', validityLabelAr: 'سنتان' },

  // ===== 60 NON-ENGLISH LANGUAGE EXAMS =====
  'delf-dalf': { cardTitle: 'DELF / DALF', fullName: 'Diplômes de Langue Française · FEI', languageLabelAr: 'اختبار اللغة الفرنسية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['فرنسا', 'كندا', 'بلجيكا', 'سويسرا'] },
  'tcf': { cardTitle: 'TCF', fullName: 'Test de Connaissance du Français · FEI', languageLabelAr: 'اختبار اللغة الفرنسية', scoreLabel: '100–699 (A1–C2)', validityLabelAr: 'سنتان', countriesAr: ['فرنسا', 'كندا'] },
  'tef': { cardTitle: 'TEF', fullName: "Test d'Évaluation de Français · CCI Paris", languageLabelAr: 'اختبار اللغة الفرنسية', scoreLabel: '0–699 (A1–C2)', validityLabelAr: 'سنتان', countriesAr: ['فرنسا', 'كندا', 'سويسرا'] },
  'dfp': { cardTitle: 'DFP', fullName: 'Diplômes de Français Professionnel · CCI Paris', languageLabelAr: 'اختبار الفرنسية المهنية', scoreLabel: 'A1–C1', validityLabelAr: 'صلاحية دائمة', countriesAr: ['فرنسا'] },
  'dcl': { cardTitle: 'DCL', fullName: 'Diplôme de Compétence en Langue · France', languageLabelAr: 'اختبار لغات مهنية', scoreLabel: 'A2–C1', validityLabelAr: 'صلاحية دائمة', countriesAr: ['فرنسا'] },
  'testdaf': { cardTitle: 'TestDaF', fullName: 'Test Deutsch als Fremdsprache · Germany', languageLabelAr: 'اختبار اللغة الألمانية', scoreLabel: 'TDN 3–5 (B2–C1)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ألمانيا'] },
  'goethe-zertifikat': { cardTitle: 'Goethe-Zertifikat', fullName: 'Goethe-Institut German Language Exams', languageLabelAr: 'اختبار اللغة الألمانية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ألمانيا', 'النمسا', 'سويسرا'] },
  'dsh': { cardTitle: 'DSH', fullName: 'Deutsche Sprachprüfung für den Hochschulzugang', languageLabelAr: 'اختبار اللغة الألمانية', scoreLabel: 'DSH 1–3 (B2–C2)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ألمانيا'] },
  'telc-deutsch': { cardTitle: 'telc Deutsch', fullName: 'telc Deutsch Language Certificates', languageLabelAr: 'اختبار اللغة الألمانية', scoreLabel: 'A1–C2', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ألمانيا', 'النمسا', 'سويسرا'] },
  'osd': { cardTitle: 'ÖSD', fullName: 'Österreichisches Sprachdiplom Deutsch · Austria', languageLabelAr: 'اختبار اللغة الألمانية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['النمسا', 'ألمانيا', 'سويسرا'] },
  'dsd-i-ii': { cardTitle: 'DSD I & II', fullName: 'Deutsches Sprachdiplom · KMK Germany', languageLabelAr: 'اختبار اللغة الألمانية', scoreLabel: 'A2–C1 (0–96)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ألمانيا'] },
  'dtz': { cardTitle: 'DTZ', fullName: 'Deutsch-Test für Zuwanderer · Germany', languageLabelAr: 'اختبار اللغة الألمانية', scoreLabel: 'A2–B1', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ألمانيا'] },
  'dele': { cardTitle: 'DELE', fullName: 'Diplomas de Español · Instituto Cervantes', languageLabelAr: 'اختبار اللغة الإسبانية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['إسبانيا'] },
  'siele': { cardTitle: 'SIELE', fullName: 'Evaluación de la Lengua Española · Cervantes', languageLabelAr: 'اختبار اللغة الإسبانية', scoreLabel: '0–1000 (A1–C1)', validityLabelAr: '5 سنوات', countriesAr: ['إسبانيا'] },
  'celu': { cardTitle: 'CELU', fullName: 'Certificado de Español: Lengua y Uso · Argentina', languageLabelAr: 'اختبار اللغة الإسبانية', scoreLabel: 'Básico–Avanzado', validityLabelAr: 'صلاحية دائمة', countriesAr: ['الأرجنتين'] },
  'hsk': { cardTitle: 'HSK', fullName: 'Hanyu Shuiping Kaoshi · Chinese Proficiency Test', languageLabelAr: 'اختبار اللغة الصينية', scoreLabel: 'HSK 1–9 (0–300)', validityLabelAr: 'سنتان', countriesAr: ['الصين'] },
  'tocfl': { cardTitle: 'TOCFL', fullName: 'Test of Chinese as a Foreign Language · Taiwan', languageLabelAr: 'اختبار اللغة الصينية', scoreLabel: 'Level 1–6 (A1–C2)', validityLabelAr: 'سنتان', countriesAr: ['تايوان'] },
  'yct': { cardTitle: 'YCT', fullName: 'Youth Chinese Test · Chinese Testing International', languageLabelAr: 'اختبار اللغة الصينية', scoreLabel: 'YCT 1–4 (0–300)', validityLabelAr: 'سنتان', countriesAr: ['الصين'] },
  'bct': { cardTitle: 'BCT', fullName: 'Business Chinese Test · CTI', languageLabelAr: 'اختبار الصينية للأعمال', scoreLabel: '0–300 (A/B)', validityLabelAr: 'سنتان', countriesAr: ['الصين'] },
  'mct': { cardTitle: 'MCT', fullName: 'Medical Chinese Test · CTI', languageLabelAr: 'اختبار الصينية الطبية', scoreLabel: '0–300 (L1–L3)', validityLabelAr: 'سنتان', countriesAr: ['الصين'] },
  'jlpt': { cardTitle: 'JLPT', fullName: 'Japanese-Language Proficiency Test · Japan', languageLabelAr: 'اختبار اللغة اليابانية', scoreLabel: 'N5–N1 (0–180)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['اليابان'] },
  'eju-japanese': { cardTitle: 'EJU Japanese', fullName: 'EJU Japanese as a Foreign Language · JASSO', languageLabelAr: 'اختبار اللغة اليابانية', scoreLabel: '0–450', validityLabelAr: 'سنتان', countriesAr: ['اليابان'] },
  'jtest': { cardTitle: 'J.TEST', fullName: 'Test of Practical Japanese · Japan', languageLabelAr: 'اختبار اللغة اليابانية', scoreLabel: '0–1000', validityLabelAr: 'صلاحية دائمة', countriesAr: ['اليابان'] },
  'bjt': { cardTitle: 'BJT', fullName: 'Business Japanese Proficiency Test · Kanken', languageLabelAr: 'اختبار اليابانية للأعمال', scoreLabel: '0–800 (J5–J1+)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['اليابان'] },
  'nat-test': { cardTitle: 'NAT-TEST', fullName: 'Japanese Language NAT-TEST', languageLabelAr: 'اختبار اللغة اليابانية', scoreLabel: '5Q–1Q (0–180)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['اليابان'] },
  'topik': { cardTitle: 'TOPIK', fullName: 'Test of Proficiency in Korean · NIIED', languageLabelAr: 'اختبار اللغة الكورية', scoreLabel: '1급–6급 (0–300)', validityLabelAr: 'سنتان', countriesAr: ['كوريا الجنوبية'] },
  'eps-topik': { cardTitle: 'EPS-TOPIK', fullName: 'Employment Permit System TOPIK · HRD Korea', languageLabelAr: 'اختبار الكورية للعمل', scoreLabel: '0–100', validityLabelAr: 'سنتان', countriesAr: ['كوريا الجنوبية'] },
  'ska': { cardTitle: 'SKA', fullName: 'Sejong Korean Language Assessment · KSIF', languageLabelAr: 'اختبار اللغة الكورية', scoreLabel: '0–800 (1급–6급)', validityLabelAr: 'سنتان', countriesAr: ['كوريا الجنوبية'] },
  'tomer': { cardTitle: 'TÖMER', fullName: 'Ankara University Turkish Proficiency Exam', languageLabelAr: 'اختبار اللغة التركية', scoreLabel: '0–100 (A1–C1)', validityLabelAr: 'سنتان', countriesAr: ['تركيا'] },
  'tys': { cardTitle: 'TYS', fullName: 'Türkçe Yeterlik Sınavı · Yunus Emre Institute', languageLabelAr: 'اختبار اللغة التركية', scoreLabel: '0–100 (B2–C2)', validityLabelAr: 'سنتان', countriesAr: ['تركيا'] },
  'cils': { cardTitle: 'CILS', fullName: 'Università per Stranieri di Siena · Italian', languageLabelAr: 'اختبار اللغة الإيطالية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['إيطاليا'] },
  'celi': { cardTitle: 'CELI', fullName: 'Università per Stranieri di Perugia · Italian', languageLabelAr: 'اختبار اللغة الإيطالية', scoreLabel: 'A1–C2', validityLabelAr: 'صلاحية دائمة', countriesAr: ['إيطاليا'] },
  'plida': { cardTitle: 'PLIDA', fullName: 'Società Dante Alighieri · Italian Certification', languageLabelAr: 'اختبار اللغة الإيطالية', scoreLabel: 'A1–C2 (0–120)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['إيطاليا'] },
  'certit': { cardTitle: 'CERT.IT', fullName: 'Università Roma Tre · Italian Certification', languageLabelAr: 'اختبار اللغة الإيطالية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['إيطاليا'] },
  'torfl-trki': { cardTitle: 'TORFL / TRKI', fullName: 'Test of Russian as a Foreign Language (ТРКИ)', languageLabelAr: 'اختبار اللغة الروسية', scoreLabel: 'A1–C2 (ТРКИ)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['روسيا'] },
  'caple': { cardTitle: 'CAPLE', fullName: 'University of Lisbon · Portuguese Certificates', languageLabelAr: 'اختبار اللغة البرتغالية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['البرتغال'] },
  'celpe-bras': { cardTitle: 'Celpe-Bras', fullName: 'INEP Brazil · Portuguese Proficiency Certificate', languageLabelAr: 'اختبار اللغة البرتغالية', scoreLabel: '0–5 (B1–C2)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['البرازيل'] },
  'nt2': { cardTitle: 'NT2', fullName: 'Staatsexamen Nederlands als Tweede Taal · DUO', languageLabelAr: 'اختبار اللغة الهولندية', scoreLabel: 'B1–B2 (Programma I/II)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['هولندا'] },
  'cnavt': { cardTitle: 'CNaVT', fullName: 'Certificaat Nederlands als Vreemde Taal · Taalunie', languageLabelAr: 'اختبار اللغة الهولندية', scoreLabel: 'A2–C1', validityLabelAr: 'صلاحية دائمة', countriesAr: ['هولندا', 'بلجيكا'] },
  'actfl-opi': { cardTitle: 'ACTFL OPI', fullName: 'ACTFL Oral Proficiency Interview · LTI', languageLabelAr: 'اختبار كفاءة متعدد اللغات', scoreLabel: 'Novice–Superior', validityLabelAr: 'سنتان', countriesAr: ['الولايات المتحدة'] },
  'actfl-wpt': { cardTitle: 'ACTFL WPT', fullName: 'ACTFL Writing Proficiency Test · LTI', languageLabelAr: 'اختبار كفاءة متعدد اللغات', scoreLabel: 'Novice–Superior', validityLabelAr: 'سنتان', countriesAr: ['الولايات المتحدة'] },
  'actfl-rpt': { cardTitle: 'ACTFL RPT', fullName: 'ACTFL Reading Proficiency Test · LTI', languageLabelAr: 'اختبار كفاءة متعدد اللغات', scoreLabel: 'Novice–Superior', validityLabelAr: 'سنتان', countriesAr: ['الولايات المتحدة'] },
  'actfl-lpt': { cardTitle: 'ACTFL LPT', fullName: 'ACTFL Listening Proficiency Test · LTI', languageLabelAr: 'اختبار كفاءة متعدد اللغات', scoreLabel: 'Novice–Superior', validityLabelAr: 'سنتان', countriesAr: ['الولايات المتحدة'] },
  'avant-stamp-4s': { cardTitle: 'Avant STAMP 4S', fullName: 'Avant Assessment Multilingual Proficiency', languageLabelAr: 'اختبار كفاءة متعدد اللغات', scoreLabel: '1–9 (A1–C1)', validityLabelAr: 'سنتان', countriesAr: ['الولايات المتحدة'] },
  'avant-apt': { cardTitle: 'Avant APT', fullName: 'Avant Arabic Proficiency Test', languageLabelAr: 'اختبار اللغة العربية', scoreLabel: '1–10 (A1–C2)', validityLabelAr: 'سنتان', countriesAr: ['الولايات المتحدة'] },
  'hamza-academic': { cardTitle: 'Hamza Academic', fullName: 'KSAA Academic Arabic Proficiency Test', languageLabelAr: 'اختبار اللغة العربية', scoreLabel: 'A1–C2', validityLabelAr: 'سنتان', countriesAr: ['السعودية'] },
  'yael-yaelnet': { cardTitle: 'YAEL / YAELNET', fullName: 'NITE Hebrew Proficiency Test', languageLabelAr: 'اختبار اللغة العبرية', scoreLabel: '50–150', validityLabelAr: 'صلاحية دائمة' },
  'norskproven': { cardTitle: 'Norskprøven', fullName: 'Official Norwegian Language Test · HK-dir', languageLabelAr: 'اختبار اللغة النرويجية', scoreLabel: 'A1–C1', validityLabelAr: 'صلاحية دائمة', countriesAr: ['النرويج'] },
  'tisus': { cardTitle: 'TISUS', fullName: 'Test in Swedish for University Studies', languageLabelAr: 'اختبار اللغة السويدية', scoreLabel: 'Pass / Fail (C1)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['السويد'] },
  'swedex': { cardTitle: 'Swedex', fullName: 'Swedish Examinations · Folkuniversitetet', languageLabelAr: 'اختبار اللغة السويدية', scoreLabel: 'A2–B2', validityLabelAr: 'صلاحية دائمة', countriesAr: ['السويد'] },
  'proeve-i-dansk-1-2-3': { cardTitle: 'Prøve i Dansk', fullName: 'Prøve i Dansk 1, 2 & 3 · Denmark', languageLabelAr: 'اختبار اللغة الدنماركية', scoreLabel: 'A2–B2', validityLabelAr: 'صلاحية دائمة', countriesAr: ['الدنمارك'] },
  'studieproeven': { cardTitle: 'Studieprøven', fullName: 'Danish Higher Education Language Exam', languageLabelAr: 'اختبار اللغة الدنماركية', scoreLabel: 'C1 Academic', validityLabelAr: 'صلاحية دائمة', countriesAr: ['الدنمارك'] },
  'yki-finnish': { cardTitle: 'YKI', fullName: 'National Certificates of Language Proficiency · Finland', languageLabelAr: 'اختبار اللغة الفنلندية', scoreLabel: 'YKI 1–6 (A1–C2)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['فنلندا'] },
  'cce-czech': { cardTitle: 'CCE Czech', fullName: 'Czech Language Certificate Exam · Charles Univ.', languageLabelAr: 'اختبار اللغة التشيكية', scoreLabel: 'A1–C1 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['التشيك'] },
  'polish-state-certificate': { cardTitle: 'Polish State Cert', fullName: 'State Certificate in Polish as a Foreign Language', languageLabelAr: 'اختبار اللغة البولندية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['بولندا'] },
  'greek-attainment': { cardTitle: 'Ellinomatheia', fullName: 'Certificate of Attainment in Greek · CGL', languageLabelAr: 'اختبار اللغة اليونانية', scoreLabel: 'A1–C2 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['اليونان'] },
  'ecl': { cardTitle: 'ECL', fullName: 'European Consortium for Modern Languages', languageLabelAr: 'اختبار لغات أوروبية', scoreLabel: 'A2–C1 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['المجر'] },
  'sproochentest': { cardTitle: 'Sproochentest', fullName: 'INLL Luxembourgish Citizenship Test', languageLabelAr: 'اختبار اللغة اللوكسمبورغية', scoreLabel: 'A2–B1', validityLabelAr: 'صلاحية دائمة', countriesAr: ['لوكسمبورغ'] },
  'teg-irish': { cardTitle: 'TEG Irish', fullName: 'Teastas Eorpach na Gaeilge · Maynooth Univ.', languageLabelAr: 'اختبار اللغة الأيرلندية', scoreLabel: 'A1–C1 (0–100)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['أيرلندا'] },
  'ukbi': { cardTitle: 'UKBI', fullName: 'Uji Kemahiran Berbahasa Indonesia', languageLabelAr: 'اختبار اللغة الإندونيسية', scoreLabel: '251–800', validityLabelAr: 'سنتان', countriesAr: ['إندونيسيا'] },

  // ===== 41 GENERAL UNDERGRADUATE ADMISSION EXAMS =====
  'sat': { cardTitle: 'SAT', fullName: 'Scholastic Assessment Test · College Board', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: '400–1600', validityLabelAr: '5 سنوات', countriesAr: ['الولايات المتحدة', 'كندا', 'المملكة المتحدة', 'تركيا'] },
  'act': { cardTitle: 'ACT', fullName: 'American College Testing · ACT Education', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: '1–36', validityLabelAr: '5 سنوات', countriesAr: ['الولايات المتحدة', 'كندا', 'المملكة المتحدة'] },
  'mcat': { cardTitle: 'MCAT', fullName: 'Medical College Admission Test · AAMC', languageLabelAr: 'اختبار قبول طبي', scoreLabel: '472–528', validityLabelAr: '3 سنوات', countriesAr: ['الولايات المتحدة', 'كندا', 'أستراليا'] },
  'lsat': { cardTitle: 'LSAT', fullName: 'Law School Admission Test · LSAC', languageLabelAr: 'اختبار قبول قانوني', scoreLabel: '120–180', validityLabelAr: '5 سنوات', countriesAr: ['الولايات المتحدة', 'كندا', 'أستراليا'] },
  'ucat': { cardTitle: 'UCAT', fullName: 'University Clinical Aptitude Test · UK/ANZ', languageLabelAr: 'اختبار قبول طبي', scoreLabel: '900–2700', validityLabelAr: 'سنة واحدة', countriesAr: ['المملكة المتحدة', 'أستراليا', 'نيوزيلندا'] },
  'gamsat': { cardTitle: 'GAMSAT', fullName: 'Graduate Medical School Admissions Test · ACER', languageLabelAr: 'اختبار قبول طبي', scoreLabel: '0–100', validityLabelAr: 'سنتان', countriesAr: ['أستراليا', 'المملكة المتحدة', 'أيرلندا'] },
  'imat': { cardTitle: 'IMAT', fullName: 'International Medical Admissions Test · Italy', languageLabelAr: 'اختبار قبول طبي', scoreLabel: '0–90', validityLabelAr: 'سنة واحدة', countriesAr: ['إيطاليا'] },
  'lnat': { cardTitle: 'LNAT', fullName: 'Law National Aptitude Test · UK', languageLabelAr: 'اختبار قبول قانوني', scoreLabel: '0–42 + Essay', validityLabelAr: 'سنة واحدة', countriesAr: ['المملكة المتحدة', 'سنغافورة'] },
  'esat': { cardTitle: 'ESAT', fullName: 'Engineering & Science Admissions Test · UAT-UK', languageLabelAr: 'اختبار قبول هندسي وعلمي', scoreLabel: '1.0–9.0', validityLabelAr: 'سنة واحدة', countriesAr: ['المملكة المتحدة'] },
  'tmua': { cardTitle: 'TMUA', fullName: 'Test of Mathematics for University Admission', languageLabelAr: 'اختبار قبول رياضيات', scoreLabel: '1.0–9.0', validityLabelAr: 'سنة واحدة', countriesAr: ['المملكة المتحدة'] },
  'tara': { cardTitle: 'TARA', fullName: 'Test of Academic Reasoning for Admissions', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: '1.0–9.0', validityLabelAr: 'سنة واحدة', countriesAr: ['المملكة المتحدة'] },
  'testas': { cardTitle: 'TestAS', fullName: 'Test for Academic Studies · Germany', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: '70–130', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ألمانيا'] },
  'tolc': { cardTitle: 'TOLC', fullName: 'Test OnLine CISIA · Italy', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: '0–50', validityLabelAr: 'سنة واحدة', countriesAr: ['إيطاليا'] },
  'cent-s': { cardTitle: 'CEnT-S', fullName: 'CISIA English Test for Sciences · Italy', languageLabelAr: 'اختبار قبول علمي وهندسي', scoreLabel: 'مقياس مُطبّع', validityLabelAr: 'سنة واحدة', countriesAr: ['إيطاليا'] },
  'pce-unedasiss': { cardTitle: 'PCE UNEDasiss', fullName: 'Pruebas de Competencias Específicas · Spain', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: '0–10 / مادة', validityLabelAr: 'سنتان', countriesAr: ['إسبانيا'] },
  'gat-qudurat': { cardTitle: 'GAT (Qudurat)', fullName: 'General Aptitude Test · ETEC (Qiyas)', languageLabelAr: 'اختبار قدرات جامعي', scoreLabel: '0–100', validityLabelAr: '5 سنوات', countriesAr: ['السعودية'] },
  'saat-tahsili': { cardTitle: 'SAAT (Tahsili)', fullName: 'Standard Achievement Admission Test · ETEC', languageLabelAr: 'اختبار تحصيلي جامعي', scoreLabel: '0–100', validityLabelAr: '5 سنوات', countriesAr: ['السعودية'] },
  'pgat-saudi': { cardTitle: 'PGAT', fullName: 'Post-Graduate General Aptitude Test · ETEC', languageLabelAr: 'اختبار قدرات للجامعيين', scoreLabel: '0–100', validityLabelAr: '5 سنوات', countriesAr: ['السعودية'] },
  'jee-main': { cardTitle: 'JEE Main', fullName: 'Joint Entrance Examination Main · NTA India', languageLabelAr: 'اختبار قبول هندسي', scoreLabel: '0–300', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'jee-advanced': { cardTitle: 'JEE Advanced', fullName: 'IIT Joint Entrance Examination Advanced · India', languageLabelAr: 'اختبار قبول هندسي', scoreLabel: '0–360', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'neet-ug': { cardTitle: 'NEET-UG', fullName: 'National Eligibility cum Entrance Test · NTA', languageLabelAr: 'اختبار قبول طبي', scoreLabel: '0–720', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'bitsat': { cardTitle: 'BITSAT', fullName: 'BITS Pilani Admission Test · India', languageLabelAr: 'اختبار قبول هندسي', scoreLabel: '0–390', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'viteee': { cardTitle: 'VITEEE', fullName: 'VIT Engineering Entrance Examination · India', languageLabelAr: 'اختبار قبول هندسي', scoreLabel: '0–400', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'srmjeee-ug': { cardTitle: 'SRMJEEE', fullName: 'SRM Joint Engineering Entrance Exam · India', languageLabelAr: 'اختبار قبول هندسي', scoreLabel: '0–130', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'met-btech': { cardTitle: 'MET B.Tech', fullName: 'Manipal Entrance Test · MAHE India', languageLabelAr: 'اختبار قبول هندسي', scoreLabel: '0–240', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'comedk-uget': { cardTitle: 'COMEDK UGET', fullName: 'Undergraduate Engineering Entrance · India', languageLabelAr: 'اختبار قبول هندسي', scoreLabel: '0–180', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'wbjee': { cardTitle: 'WBJEE', fullName: 'West Bengal Joint Entrance Examination · India', languageLabelAr: 'اختبار قبول هندسي', scoreLabel: '0–200', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'uceed': { cardTitle: 'UCEED', fullName: 'Undergraduate Common Entrance Exam for Design', languageLabelAr: 'اختبار قبول تصميم', scoreLabel: '0–300', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'ipmat-indore': { cardTitle: 'IPMAT Indore', fullName: 'IIM Indore Integrated Management Test', languageLabelAr: 'اختبار قبول إدارة', scoreLabel: 'ATS Composite', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'ipmat-rohtak': { cardTitle: 'IPMAT Rohtak', fullName: 'IIM Rohtak Integrated Management Test', languageLabelAr: 'اختبار قبول إدارة', scoreLabel: '0–480', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'jipmat': { cardTitle: 'JIPMAT', fullName: 'Joint Integrated Management Admission · NTA', languageLabelAr: 'اختبار قبول إدارة', scoreLabel: '0–400', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'iimb-ug-admissions-test': { cardTitle: 'IIMB UG Test', fullName: 'IIM Bangalore Undergraduate Admissions Test', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: 'مقياس تنافسي', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'mdcat': { cardTitle: 'MDCAT', fullName: 'Medical & Dental College Admission Test · PMDC', languageLabelAr: 'اختبار قبول طبي', scoreLabel: '0–180', validityLabelAr: '3 سنوات', countriesAr: ['باكستان'] },
  'fast-nuces-admission-test': { cardTitle: 'FAST-NUCES', fullName: 'National University of Computer & Emerging Sciences', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['باكستان'] },
  'dgs': { cardTitle: 'DGS', fullName: 'Dikey Geçiş Sınavı · ÖSYM Turkey', languageLabelAr: 'اختبار تجسير جامعي', scoreLabel: '100–500', validityLabelAr: 'سنة واحدة', countriesAr: ['تركيا'] },
  'dus': { cardTitle: 'DUS', fullName: 'Diş Hekimliğinde Uzmanlık Sınavı · ÖSYM', languageLabelAr: 'اختبار تخصص طب أسنان', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['تركيا'] },
  'eus': { cardTitle: 'EUS', fullName: 'Eczacılıkta Uzmanlık Sınavı · ÖSYM Turkey', languageLabelAr: 'اختبار تخصص صيدلة', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['تركيا'] },
  'ydus': { cardTitle: 'YDUS', fullName: 'Tıpta Yan Dal Uzmanlık Sınavı · ÖSYM Turkey', languageLabelAr: 'اختبار تخصص طبي دقيق', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['تركيا'] },
  'sts-tip-doktorlugu': { cardTitle: 'STS Tıp', fullName: 'Medical Equivalency Exam · ÖSYM Turkey', languageLabelAr: 'اختبار معادلة الطب', scoreLabel: '0–100 (نجاح ≥40)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['تركيا'] },
  'sts-dis-hekimligi': { cardTitle: 'STS Diş', fullName: 'Dentistry Equivalency Exam · ÖSYM Turkey', languageLabelAr: 'اختبار معادلة طب الأسنان', scoreLabel: '0–100 (نجاح ≥40)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['تركيا'] },
  'sts-eczacilik': { cardTitle: 'STS Eczacılık', fullName: 'Pharmacy Equivalency Exam · ÖSYM Turkey', languageLabelAr: 'اختبار معادلة الصيدلة', scoreLabel: '0–100 (نجاح ≥40)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['تركيا'] },

  // ===== 50 GRADUATE ADMISSION EXAMS =====
  'gre': { cardTitle: 'GRE', fullName: 'Graduate Record Examinations General · ETS', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '260–340 + AW 0–6', validityLabelAr: '5 سنوات', countriesAr: ['الولايات المتحدة', 'كندا', 'المملكة المتحدة', 'ألمانيا'] },
  'gre-subject-tests': { cardTitle: 'GRE Subject', fullName: 'GRE Subject Tests (Math / Physics / Psych) · ETS', languageLabelAr: 'اختبار دراسات عليا تخصصي', scoreLabel: '200–990', validityLabelAr: '5 سنوات', countriesAr: ['الولايات المتحدة', 'كندا'] },
  'gmat': { cardTitle: 'GMAT', fullName: 'GMAT Focus Edition · GMAC Business Admission', languageLabelAr: 'اختبار إدارة أعمال (MBA)', scoreLabel: '205–805', validityLabelAr: '5 سنوات', countriesAr: ['الولايات المتحدة', 'المملكة المتحدة', 'كندا', 'فرنسا'] },
  'ea': { cardTitle: 'EA (GMAC)', fullName: 'Executive Assessment for EMBA · GMAC', languageLabelAr: 'اختبار إدارة تنفيذية', scoreLabel: '100–200', validityLabelAr: '5 سنوات', countriesAr: ['الولايات المتحدة', 'المملكة المتحدة'] },
  'nmat-by-gmac': { cardTitle: 'NMAT', fullName: 'NMAT by GMAC · Management Admission', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '36–360', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند', 'جنوب أفريقيا'] },
  'cat': { cardTitle: 'CAT', fullName: 'Common Admission Test · IIM India', languageLabelAr: 'اختبار إدارة أعمال (MBA)', scoreLabel: '0–204 + Percentile', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'xat': { cardTitle: 'XAT', fullName: 'Xavier Aptitude Test · XLRI India', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '0–95 + Percentile', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'snap': { cardTitle: 'SNAP', fullName: 'Symbiosis National Aptitude Test · India', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '0–60', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'cmat': { cardTitle: 'CMAT', fullName: 'Common Management Admission Test · NTA', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '0–400', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'mat': { cardTitle: 'MAT', fullName: 'Management Aptitude Test · AIMA India', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '199–801', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'atma': { cardTitle: 'ATMA', fullName: 'AIMS Test for Management Admissions · India', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '0–180 + Percentile', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'tancet-mba-mca': { cardTitle: 'TANCET', fullName: 'Tamil Nadu Common Entrance Test · Anna Univ.', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'gate': { cardTitle: 'GATE', fullName: 'Graduate Aptitude Test in Engineering · India', languageLabelAr: 'اختبار دراسات عليا هندسية', scoreLabel: '0–1000', validityLabelAr: '3 سنوات', countriesAr: ['الهند', 'سنغافورة', 'ألمانيا'] },
  'cuet-pg': { cardTitle: 'CUET-PG', fullName: 'Common University Entrance Test PG · NTA', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '0–300', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'iit-jam': { cardTitle: 'IIT JAM', fullName: 'Joint Admission Test for Masters · IIT India', languageLabelAr: 'اختبار ماجستير علمي', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'ceed': { cardTitle: 'CEED', fullName: 'Common Entrance Exam for Design · IIT Bombay', languageLabelAr: 'اختبار دراسات عليا تصميم', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'bits-hd': { cardTitle: 'BITS HD', fullName: 'BITS Pilani Higher Degree Admission · India', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '0–300', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'iiith-pgee': { cardTitle: 'IIITH PGEE', fullName: 'IIIT Hyderabad Postgraduate Entrance Exam', languageLabelAr: 'اختبار دراسات عليا حاسوب', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'nimcet': { cardTitle: 'NIMCET', fullName: 'NIT MCA Common Entrance Test · India', languageLabelAr: 'اختبار ماجستير حاسوب', scoreLabel: '0–1000', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'neet-pg': { cardTitle: 'NEET-PG', fullName: 'National Eligibility Entrance Test PG · NBEMS', languageLabelAr: 'اختبار تخصص طبي', scoreLabel: '0–800', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'ini-cet-january': { cardTitle: 'INI-CET', fullName: 'AIIMS & INI Medical Postgraduate Entrance', languageLabelAr: 'اختبار تخصص طبي', scoreLabel: '0–200', validityLabelAr: '6 أشهر', countriesAr: ['الهند'] },
  'gpat': { cardTitle: 'GPAT', fullName: 'Graduate Pharmacy Aptitude Test · NBEMS', languageLabelAr: 'اختبار ماجستير صيدلة', scoreLabel: '0–500', validityLabelAr: '3 سنوات', countriesAr: ['الهند'] },
  'niper-jee': { cardTitle: 'NIPER JEE', fullName: 'NIPER Pharmaceutical Sciences PG Entrance', languageLabelAr: 'اختبار دراسات صيدلانية', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'gat-b': { cardTitle: 'GAT-B', fullName: 'Graduate Aptitude Test Biotechnology · NTA', languageLabelAr: 'اختبار ماجستير تقنية حيوية', scoreLabel: '0–240', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'icar-aieea-pg': { cardTitle: 'ICAR AIEEA PG', fullName: 'ICAR Agricultural Postgraduate Exam · NTA', languageLabelAr: 'اختبار دراسات زراعية', scoreLabel: '0–480', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'clat-pg': { cardTitle: 'CLAT-PG', fullName: 'Common Law Admission Test Postgraduate · India', languageLabelAr: 'اختبار ماجستير قانون', scoreLabel: '0–120', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'ugc-net-december': { cardTitle: 'UGC-NET', fullName: 'UGC National Eligibility Test & JRF · NTA', languageLabelAr: 'اختبار أهلية أكاديمية ودكتوراه', scoreLabel: '0–300', validityLabelAr: '3 سنوات (JRF)', countriesAr: ['الهند'] },
  'jest': { cardTitle: 'JEST', fullName: 'Joint Entrance Screening Test · Physics/CS', languageLabelAr: 'اختبار دكتوراه علمي', scoreLabel: '0–100 + Rank', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'tifr-gs': { cardTitle: 'TIFR GS', fullName: 'TIFR Graduate School Admissions · India', languageLabelAr: 'اختبار دراسات بحثية', scoreLabel: 'فرز ومقابلة', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'isi-admission-test': { cardTitle: 'ISI Test', fullName: 'Indian Statistical Institute Admission Test', languageLabelAr: 'اختبار إحصاء ورياضيات', scoreLabel: 'مقياس تنافسي', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'nbhm': { cardTitle: 'NBHM', fullName: 'NBHM Mathematics Scholarship Exam · India', languageLabelAr: 'اختبار منح رياضيات عليا', scoreLabel: 'تحريري ومقابلة', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'ales': { cardTitle: 'ALES', fullName: 'Academic Personnel & Postgraduate Exam · ÖSYM', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '0–100', validityLabelAr: '5 سنوات', countriesAr: ['تركيا'] },
  'tus': { cardTitle: 'TUS', fullName: 'Medical Specialty Entrance Exam · ÖSYM Turkey', languageLabelAr: 'اختبار تخصص طبي', scoreLabel: '0–100', validityLabelAr: 'سنة واحدة', countriesAr: ['تركيا'] },
  'china-kaoyan': { cardTitle: 'China Kaoyan', fullName: 'National Postgraduate Entrance Exam · China', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '0–500', validityLabelAr: 'سنة واحدة', countriesAr: ['الصين'] },
  'msra': { cardTitle: 'MSRA', fullName: 'Multi-Specialty Recruitment Assessment · NHS', languageLabelAr: 'اختبار تخصص طبي', scoreLabel: '0–600', validityLabelAr: 'سنة واحدة', countriesAr: ['المملكة المتحدة'] },
  'casper': { cardTitle: 'Casper', fullName: 'Situational Judgment Test · Acuity Insights', languageLabelAr: 'اختبار تقييم موقفي', scoreLabel: 'Quartile 1–4', validityLabelAr: 'سنة واحدة', countriesAr: ['كندا', 'الولايات المتحدة', 'أستراليا'] },
  'bocconi-graduate-online-test': { cardTitle: 'Bocconi Test', fullName: 'Bocconi Graduate Online Test · Italy', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '0–40', validityLabelAr: 'سنة واحدة', countriesAr: ['إيطاليا'] },
  'iegat': { cardTitle: 'ieGAT', fullName: 'IE Global Admissions Test · IE University', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: 'تقييم شمولي', validityLabelAr: 'سنتان', countriesAr: ['إسبانيا'] },
  'tage-mage': { cardTitle: 'TAGE MAGE', fullName: 'Management Aptitude Test · FNEGE France', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '0–600', validityLabelAr: 'سنتان', countriesAr: ['فرنسا'] },
  'score-iae-message': { cardTitle: 'Score IAE-Message', fullName: 'IAE Management Admission Test · France', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '0–400', validityLabelAr: '3 سنوات', countriesAr: ['فرنسا'] },
  'gtebs': { cardTitle: 'GTEBS', fullName: 'Graduate Test Economics & Business · ITB', languageLabelAr: 'اختبار اقتصاد وإدارة', scoreLabel: '70–130', validityLabelAr: 'سنتان', countriesAr: ['ألمانيا'] },
  'hec-hat': { cardTitle: 'HEC HAT', fullName: 'Higher Education Aptitude Test · HEC Pakistan', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '0–100', validityLabelAr: 'سنتان', countriesAr: ['باكستان'] },
  'nts-gat-general': { cardTitle: 'NTS GAT General', fullName: 'Graduate Assessment Test General · Pakistan', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '0–100', validityLabelAr: 'سنتان', countriesAr: ['باكستان'] },
  'nts-gat-subject': { cardTitle: 'NTS GAT Subject', fullName: 'Graduate Assessment Test Subject · Pakistan', languageLabelAr: 'اختبار دكتوراه تخصصي', scoreLabel: '0–100', validityLabelAr: 'سنتان', countriesAr: ['باكستان'] },
  'exani-iii': { cardTitle: 'EXANI-III', fullName: 'National Postgraduate Entrance · CENEVAL Mexico', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '700–1300', validityLabelAr: 'سنة واحدة', countriesAr: ['المكسيك'] },
  'paep': { cardTitle: 'PAEP', fullName: 'Postgraduate Admission Test · Tec de Monterrey', languageLabelAr: 'اختبار دراسات عليا', scoreLabel: '200–800', validityLabelAr: 'سنتان', countriesAr: ['المكسيك'] },
  'teste-anpad': { cardTitle: 'Teste ANPAD', fullName: 'Graduate Management Exam · ANPAD Brazil', languageLabelAr: 'اختبار إدارة أعمال', scoreLabel: '0–600 (IRT)', validityLabelAr: 'سنتان', countriesAr: ['البرازيل'] },
  'anpec': { cardTitle: 'ANPEC', fullName: 'National Economics Postgraduate Exam · Brazil', languageLabelAr: 'اختبار دراسات اقتصادية', scoreLabel: 'ترتيب معياري', validityLabelAr: 'سنة واحدة', countriesAr: ['البرازيل'] },
  'poscomp': { cardTitle: 'POSCOMP', fullName: 'National Postgraduate Computing Exam · SBC', languageLabelAr: 'اختبار دراسات حاسوب', scoreLabel: '0–70', validityLabelAr: 'سنتان', countriesAr: ['البرازيل'] },
  'euf-physics': { cardTitle: 'EUF Physics', fullName: 'Unified Physics Postgraduate Exam · SBF Brazil', languageLabelAr: 'اختبار دراسات فيزياء', scoreLabel: '0–10', validityLabelAr: 'سنتان', countriesAr: ['البرازيل'] },

  // ===== 41 NATIONAL & INTERNATIONAL ADMISSION EXAMS =====
  'ib-diploma-programme': { cardTitle: 'IB Diploma', fullName: 'International Baccalaureate Diploma Programme', languageLabelAr: 'شهادة ثانوية دولية', scoreLabel: '0–45 (نجاح ≥24)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['المملكة المتحدة', 'الولايات المتحدة', 'كندا', 'ألمانيا', 'سويسرا'] },
  'a-level': { cardTitle: 'A-Level', fullName: 'GCE A-Level & International AS/A Level · UK', languageLabelAr: 'شهادة ثانوية دولية', scoreLabel: 'Grades A*–E', validityLabelAr: 'صلاحية دائمة', countriesAr: ['المملكة المتحدة', 'كندا', 'أستراليا'] },
  'gcse-england-uk': { cardTitle: 'GCSE', fullName: 'General Certificate of Secondary Education · UK', languageLabelAr: 'شهادة ثانوية بريطانية', scoreLabel: 'Grades 9–1', validityLabelAr: 'صلاحية دائمة', countriesAr: ['المملكة المتحدة'] },
  'scottish-highers-advanced-highers-uk': { cardTitle: 'Scottish Highers', fullName: 'Highers & Advanced Highers · Scotland UK', languageLabelAr: 'شهادة ثانوية اسكتلندية', scoreLabel: 'Grades A–D', validityLabelAr: 'صلاحية دائمة', countriesAr: ['المملكة المتحدة'] },
  'csca': { cardTitle: 'CSCA', fullName: 'China Scholastic Competency Assessment', languageLabelAr: 'اختبار قبول جامعي دولي', scoreLabel: '0–100 / مادة', validityLabelAr: 'سنتان', countriesAr: ['الصين'] },
  'gaokao-china': { cardTitle: 'Gaokao', fullName: 'National College Entrance Examination · China', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–750', validityLabelAr: 'سنة واحدة', countriesAr: ['الصين'] },
  'eju': { cardTitle: 'EJU', fullName: 'Examination for Japanese University Admission', languageLabelAr: 'اختبار قبول دولي', scoreLabel: '0–850', validityLabelAr: 'سنتان', countriesAr: ['اليابان'] },
  'common-test-japan': { cardTitle: 'Common Test (JP)', fullName: 'Common Test for University Admissions · DNC', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–1000', validityLabelAr: 'سنة واحدة', countriesAr: ['اليابان'] },
  'csat-south-korea': { cardTitle: 'CSAT (Suneung)', fullName: 'College Scholastic Ability Test · South Korea', languageLabelAr: 'اختبار قبول وطني', scoreLabel: 'Grades 1–9', validityLabelAr: 'سنة واحدة', countriesAr: ['كوريا الجنوبية'] },
  'tr-yos': { cardTitle: 'TR-YÖS', fullName: 'Turkey Foreign Student Admission Exam · ÖSYM', languageLabelAr: 'اختبار قبول دولي', scoreLabel: '100–500', validityLabelAr: 'سنتان', countriesAr: ['تركيا'] },
  'yks': { cardTitle: 'YKS', fullName: 'Higher Education Institutions Exam · ÖSYM', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '100–500', validityLabelAr: 'سنة واحدة', countriesAr: ['تركيا'] },
  'abitur-germany': { cardTitle: 'Abitur', fullName: 'Allgemeine Hochschulreife · Germany', languageLabelAr: 'شهادة ثانوية ألمانية', scoreLabel: '1.0–4.0 (900 pts)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ألمانيا'] },
  'french-baccalaureat': { cardTitle: 'Baccalauréat', fullName: 'Baccalauréat Général et Technologique · France', languageLabelAr: 'شهادة ثانوية فرنسية', scoreLabel: '0–20 (نجاح ≥10)', validityLabelAr: 'صلاحية دائمة', countriesAr: ['فرنسا'] },
  'pau-spain': { cardTitle: 'PAU (Spain)', fullName: 'Prueba de Acceso a la Universidad · Spain', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–14', validityLabelAr: 'صلاحية دائمة', countriesAr: ['إسبانيا'] },
  'portugal-national-exams-provas-ingresso': { cardTitle: 'Provas de Ingresso', fullName: 'Exames Finais Nacionais · DGES Portugal', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–200', validityLabelAr: '4 سنوات', countriesAr: ['البرتغال'] },
  'matura-europe': { cardTitle: 'Matura (Europe)', fullName: 'European Upper-Secondary Leaving Exams', languageLabelAr: 'شهادة ثانوية أوروبية', scoreLabel: 'مقياس وطني', validityLabelAr: 'صلاحية دائمة', countriesAr: ['سويسرا', 'النمسا', 'بولندا', 'التشيك', 'إيطاليا'] },
  'leaving-certificate-ireland': { cardTitle: 'Leaving Cert', fullName: 'Irish Leaving Certificate · SEC Ireland', languageLabelAr: 'شهادة ثانوية أيرلندية', scoreLabel: '0–625 CAO', validityLabelAr: 'صلاحية دائمة', countriesAr: ['أيرلندا'] },
  'ged-united-states': { cardTitle: 'GED', fullName: 'General Educational Development · USA', languageLabelAr: 'معادلة ثانوية أمريكية', scoreLabel: '100–200 / مادة', validityLabelAr: 'صلاحية دائمة', countriesAr: ['الولايات المتحدة', 'كندا'] },
  'alberta-diploma-exams-canada': { cardTitle: 'Alberta Diploma', fullName: 'Alberta Grade 12 Diploma Exams · Canada', languageLabelAr: 'شهادة ثانوية كندية', scoreLabel: '0–100%', validityLabelAr: 'صلاحية دائمة', countriesAr: ['كندا'] },
  'ossd-osslt-ontario-canada': { cardTitle: 'OSSD / OSSLT', fullName: 'Ontario Secondary School Diploma · Canada', languageLabelAr: 'شهادة ثانوية كندية', scoreLabel: '30 Credits', validityLabelAr: 'صلاحية دائمة', countriesAr: ['كندا'] },
  'nsw-hsc-australia': { cardTitle: 'NSW HSC', fullName: 'New South Wales Higher School Certificate', languageLabelAr: 'شهادة ثانوية أسترالية', scoreLabel: 'ATAR 0–99.95', validityLabelAr: 'صلاحية دائمة', countriesAr: ['أستراليا'] },
  'vce-victoria-australia': { cardTitle: 'VCE (Victoria)', fullName: 'Victorian Certificate of Education · Australia', languageLabelAr: 'شهادة ثانوية أسترالية', scoreLabel: '0–50 + ATAR', validityLabelAr: 'صلاحية دائمة', countriesAr: ['أستراليا'] },
  'ncea-new-zealand': { cardTitle: 'NCEA', fullName: 'National Certificate of Educational Achievement', languageLabelAr: 'شهادة ثانوية نيوزيلندية', scoreLabel: 'Levels 1–3', validityLabelAr: 'صلاحية دائمة', countriesAr: ['نيوزيلندا'] },
  'cuet-ug': { cardTitle: 'CUET-UG', fullName: 'Common University Entrance Test UG · NTA', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–250 / مادة', validityLabelAr: 'سنة واحدة', countriesAr: ['الهند'] },
  'hkdse-hong-kong': { cardTitle: 'HKDSE', fullName: 'Hong Kong Diploma of Secondary Education', languageLabelAr: 'شهادة ثانوية دولية', scoreLabel: 'Levels 1–5**', validityLabelAr: 'صلاحية دائمة', countriesAr: ['هونغ كونغ'] },
  'gsat-taiwan': { cardTitle: 'GSAT (Taiwan)', fullName: 'General Scholastic Ability Test · CEEC Taiwan', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '1–15 / مادة', validityLabelAr: 'سنة واحدة', countriesAr: ['تايوان'] },
  'singapore-cambridge-gce-a-level': { cardTitle: 'Singapore A-Level', fullName: 'Singapore-Cambridge GCE A-Level · SEAB', languageLabelAr: 'شهادة ثانوية سنغافورية', scoreLabel: '0–70 UAS', validityLabelAr: 'صلاحية دائمة', countriesAr: ['سنغافورة'] },
  'stpm-malaysia': { cardTitle: 'STPM', fullName: 'Sijil Tinggi Persekolahan Malaysia · MPM', languageLabelAr: 'شهادة ثانوية ماليزية', scoreLabel: 'CGPA 0–4.00', validityLabelAr: 'صلاحية دائمة', countriesAr: ['ماليزيا'] },
  'utbk-snbt-indonesia': { cardTitle: 'UTBK-SNBT', fullName: 'Computer-Based National Entrance · Indonesia', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–1000 (IRT)', validityLabelAr: 'سنة واحدة', countriesAr: ['إندونيسيا'] },
  'tgat-tpat-a-level-tcas-thailand': { cardTitle: 'TCAS (TGAT/TPAT)', fullName: 'Thai University Central Admission System', languageLabelAr: 'منظومة قبول وطني', scoreLabel: '0–100 / مادة', validityLabelAr: 'سنة واحدة', countriesAr: ['تايلاند'] },
  'thpt-graduation-vietnam': { cardTitle: 'THPT (Vietnam)', fullName: 'National High School Graduation Exam · Vietnam', languageLabelAr: 'اختبار تخرج وقبول وطني', scoreLabel: '0–10 / مادة', validityLabelAr: 'سنة واحدة', countriesAr: ['فيتنام'] },
  'upcat-philippines': { cardTitle: 'UPCAT', fullName: 'Univ. of the Philippines College Admission Test', languageLabelAr: 'اختبار قبول جامعي', scoreLabel: 'UPG Index', validityLabelAr: 'سنة واحدة', countriesAr: ['الفلبين'] },
  'unt-ent-kazakhstan': { cardTitle: 'UNT / ЕНТ', fullName: 'Unified National Testing · Kazakhstan', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–140', validityLabelAr: 'سنة واحدة', countriesAr: ['كازاخستان'] },
  'enem-brazil': { cardTitle: 'ENEM', fullName: 'Exame Nacional do Ensino Médio · INEP Brazil', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–1000 (IRT)', validityLabelAr: 'سنة واحدة', countriesAr: ['البرازيل'] },
  'exani-ii-mexico': { cardTitle: 'EXANI-II', fullName: 'National Higher Education Entrance · CENEVAL', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '700–1300', validityLabelAr: 'سنة واحدة', countriesAr: ['المكسيك'] },
  'paes-chile': { cardTitle: 'PAES (Chile)', fullName: 'Prueba de Acceso a la Educación Superior', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '100–1000', validityLabelAr: 'سنتان', countriesAr: ['تشيلي'] },
  'saber-11-colombia': { cardTitle: 'Saber 11°', fullName: 'ICFES Secondary State Exam · Colombia', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–500', validityLabelAr: 'صلاحية دائمة', countriesAr: ['كولومبيا'] },
  'nsc-south-africa': { cardTitle: 'NSC (Matric)', fullName: 'National Senior Certificate · South Africa', languageLabelAr: 'شهادة ثانوية وطنية', scoreLabel: 'Levels 1–7', validityLabelAr: 'صلاحية دائمة', countriesAr: ['جنوب أفريقيا'] },
  'kcse-kenya': { cardTitle: 'KCSE', fullName: 'Kenya Certificate of Secondary Education · KNEC', languageLabelAr: 'شهادة ثانوية وطنية', scoreLabel: 'Grades A–E', validityLabelAr: 'صلاحية دائمة', countriesAr: ['كينيا'] },
  'utme-jamb-nigeria': { cardTitle: 'UTME (JAMB)', fullName: 'Unified Tertiary Matriculation Exam · JAMB', languageLabelAr: 'اختبار قبول وطني', scoreLabel: '0–400', validityLabelAr: 'سنة واحدة', countriesAr: ['نيجيريا'] },
  'wassce-west-africa': { cardTitle: 'WASSCE', fullName: 'West African Senior School Certificate · WAEC', languageLabelAr: 'شهادة ثانوية إقليمية', scoreLabel: 'Grades A1–F9', validityLabelAr: 'صلاحية دائمة', countriesAr: ['نيجيريا'] },
};

export function getCanonicalExamMeta(
  exam: Pick<Exam, 'slug' | 'id'>,
): CanonicalExamMeta | undefined {
  const slug = (exam.slug || exam.id || '').toLowerCase().trim();
  return CANONICAL_EXAM_META[slug];
}

export function getCanonicalExamCardTitle(exam: Pick<Exam, 'slug' | 'id' | 'name' | 'nameEn' | 'abbreviation'>): string {
  const mapped = getCanonicalExamMeta(exam);
  if (mapped) return mapped.cardTitle;
  const abbr = (exam.abbreviation || '').trim();
  if (abbr && !/[\u0600-\u06FF]/.test(abbr)) return abbr;
  const en = (exam.nameEn || '').trim();
  if (en && !/[\u0600-\u06FF]/.test(en)) return en;
  return (exam.name || '').trim();
}

export function getCanonicalExamSubtitle(exam: Pick<Exam, 'slug' | 'id' | 'name' | 'nameEn' | 'providerName'>): string {
  const mapped = getCanonicalExamMeta(exam);
  if (mapped?.fullName) return mapped.fullName;
  if (exam.providerName?.trim()) return exam.providerName.trim();
  return exam.nameEn || '';
}

export function getCanonicalExamScoreLabel(exam: Pick<Exam, 'slug' | 'id' | 'scoreRange'>): string {
  const mapped = getCanonicalExamMeta(exam);
  if (mapped?.scoreLabel) return mapped.scoreLabel;
  return exam.scoreRange || 'مقياس معتمد';
}

export function getCanonicalExamValidityLabel(exam: Pick<Exam, 'slug' | 'id' | 'validity' | 'resultNotes'>): string {
  const mapped = getCanonicalExamMeta(exam);
  if (mapped?.validityLabelAr) return mapped.validityLabelAr;
  if (exam.validity?.trim()) return exam.validity.trim();
  const note = (exam.resultNotes || []).join(' ');
  const monthsMatch = note.match(/(\d+)\s*شهر/);
  if (monthsMatch) {
    const m = Number(monthsMatch[1]);
    if (m === 0) return 'صلاحية دائمة';
    if (m === 24) return 'سنتان';
    if (m === 36) return '3 سنوات';
    if (m === 60) return '5 سنوات';
  }
  return 'سنتان';
}

const EXAM_LOGO_FILES: Array<{ match: RegExp; file: string; bgClass?: string }> = [
  // English exams (IELTS & TOEFL iBT use ultra-crisp instant inline vector SVG badges in FeaturedExams)
  { match: /duolingo|\bdet\b/i, file: 'duolingo.png', bgClass: 'bg-[#58CC02]' },
  { match: /\bpte\b/i, file: 'pte.png' },
  { match: /peic|versant|pearson/i, file: 'pearson.png' },
  { match: /\boet\b/i, file: 'oet.png' },
  { match: /celpip/i, file: 'celpip.png' },
  { match: /cael/i, file: 'cael.png' },
  { match: /languagecert|^lc\s/i, file: 'languagecert.png' },
  { match: /englishscore/i, file: 'englishscore.png' },
  { match: /trinity/i, file: 'trinity.png' },
  { match: /itep/i, file: 'itep.png' },
  { match: /michigan|ecpe|ecce|\bmet\s*go\b|michigan.*met/i, file: 'michigan.png' },
  { match: /\bstep\b|\bept\b|gat-qudurat|saat-tahsili|pgat-saudi|qudurat|tahsili/i, file: 'etec.png' },
  { match: /ef\s*set/i, file: 'efset.png' },
  { match: /oxford.*ellt|\bellt\b/i, file: 'oxfordellt.png' },
  { match: /oxford|\bote\b/i, file: 'oxford.png' },
  { match: /ielca/i, file: 'ielca.png' },
  { match: /gtec/i, file: 'gtec.png' },
  { match: /toeic/i, file: 'toefl.png' },

  // Admission, Graduate & National exams (17 newly fetched verified crisp PNG logos)
  { match: /\bsat\b(?!.*(?:esat|gamsat|lsat|csat|gsat|bitsat|saat))/i, file: 'collegeboard.png' },
  { match: /\bucat\b/i, file: 'ucat.png' },
  { match: /\bmcat\b/i, file: 'aamc.png' },
  { match: /\bgmat\b|\bnmat\b|executive-assessment|\bea\s*\(gmac\)/i, file: 'gmac.png' },
  { match: /\bged\b/i, file: 'ged.png' },
  { match: /\biegat\b/i, file: 'ie-uni.png' },
  { match: /\bcasper\b/i, file: 'casper.png' },
  { match: /singapore.*a-level|seab/i, file: 'seab.png' },
  { match: /exani/i, file: 'ceneval.png' },
  { match: /\bxat\b/i, file: 'xlri-xat.png' },
  { match: /\bgtebs\b/i, file: 'itb-tests.png' },
  { match: /\bmsra\b/i, file: 'nhs-hee.png' },
  { match: /nts-gat|nts\s+gat/i, file: 'nts-pk.png' },
  { match: /hec-hat|hec\s+hat/i, file: 'hec-pk.png' },
  { match: /tcas|tgat/i, file: 'mytcas.png' },
  { match: /\bncea\b/i, file: 'nzqa.png' },
  { match: /bitsat|bits-hd|bits\s+hd/i, file: 'bits-pilani.png' },

  // Non-English exams (19 verified crisp high-res logos)
  { match: /goethe/i, file: 'goethe.png' },
  { match: /\btopik\b(?!.*eps)/i, file: 'topik.png' },
  { match: /\bactfl\b/i, file: 'actfl.png' },
  { match: /\bavant\b|stamp\s*4s/i, file: 'avant.png' },
  { match: /\btef\b|\bdfp\b/i, file: 'cci-paris.png' },
  { match: /\bceli\b/i, file: 'celi.png' },
  { match: /\bcnavt\b/i, file: 'cll.png' },
  { match: /\becl\b/i, file: 'ecl.png' },
  { match: /swedex/i, file: 'folkuniversitetet.png' },
  { match: /\bbjt\b/i, file: 'kanken.png' },
  { match: /\bska\b/i, file: 'ksif.png' },
  { match: /yael/i, file: 'nite.png' },
  { match: /\bnt2\b/i, file: 'nt2.png' },
  { match: /\byki\b/i, file: 'oph.png' },
  { match: /\b(?:ösd|osd)\b/i, file: 'osd.png' },
  { match: /polish/i, file: 'polish-cert.png' },
  { match: /tisus/i, file: 'stockholm-u.png' },
  { match: /\bukbi\b/i, file: 'ukbi.png' },
  { match: /cert\.?it/i, file: 'uniroma3.png' },
];

export const ExamRealLogoOrFallback: React.FC<{
  name: string;
  className?: string;
  renderFallback: () => React.ReactNode;
}> = ({ name, className = 'w-full h-full', renderFallback }) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const found = EXAM_LOGO_FILES.find((e) => e.match.test(name || ''));

  if (found && !failed) {
    return (
      <div
        className={`relative ${className} ${loaded ? (found.bgClass || 'bg-white') : ''} flex items-center justify-center overflow-hidden`}
      >
        {!loaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            {renderFallback()}
          </div>
        )}
        <img
          src={`/logos/exams/${found.file}`}
          alt={name}
          loading="eager"
          decoding="async"
          className={`w-full h-full object-cover transition-opacity duration-150 ${loaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      </div>
    );
  }
  return <>{renderFallback()}</>;
};
