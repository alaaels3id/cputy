import type { Translations } from './index';
import { isWin } from './platform';
import { cleaningAr } from './cleaning';
import { screensAr } from './screens';
import { storageMapAr } from './storageMap';

export const ar: Translations = {
  appName: 'CPUTY',
  smartScan: 'الفحص الذكي',
  systemJunk: 'مخلفات النظام',
  developerJunk: 'مخلفات المطوّر',
  browsersPrivacy: 'المتصفحات',
  photosMedia: 'الصور والوسائط',
  cloudLarge: 'السحابة والملفات الكبيرة',
  duplicateFinder: 'الملفات المكررة',
  appUninstaller: 'إزالة التطبيقات',
  systemHealth: 'صحة النظام',
  preferencesLogs: 'الإعدادات والسجلات',

  sectionCleanup: 'التنظيف',
  sectionProtection: 'الحماية',
  sectionSpeed: 'السرعة',
  sectionFiles: 'الملفات',
  sectionApplications: 'التطبيقات',

  rescan: 'إعادة الفحص',

  macintoshHD: isWin ? 'القرص المحلي (C:)' : 'قرص Macintosh HD',

  searchFilesPlaceholder: 'بحث عن الملفات...',

  chooseFolderToScan: 'اختار فولدر للفحص',

  dismiss: 'إغلاق',
  fullDiskAccessTitle: 'فيه فولدرات مخفية عن الفحص',
  fullDiskAccessBody: 'من غير صلاحية الوصول الكامل للقرص (Full Disk Access)، macOS بيمنع CPUTY من فولدرات زي Mail وMessages وSafari، فالأحجام اللي بتظهر أقل من الحقيقية. بعد ما تفعّلها، اقفل CPUTY وافتحه تاني. لو هي مفعّلة أصلًا، امسح CPUTY من القائمة وضيفه من جديد.',
  fullDiskAccessOpenSettings: 'افتح الإعدادات',
  fullDiskAccessNotNow: 'مش دلوقتي',
  revealInFinder: isWin ? 'فتح في مستكشف الملفات' : 'إظهار في Finder',
  selectAll: 'تحديد الكل',

  speedTest: 'سرعة الإنترنت',

  // نصوص كانت مكتوبة داخل الشاشات.
  junkFound: (size) => `${size} جاهزة للتنظيف`,
  systemEmptyDesc: 'ملفات كاش وسجلات النظام لديك نظيفة تماماً.',
  developerEmptyDesc: 'مخرجات البناء وحزم التطوير نظيفة ومحسنة.',
  browsersEmptyDesc: 'بيانات التصفح وكاش ملفات الويب نظيفة تماماً.',
  photosEmptyDesc: 'مخرجات الصور والوسائط المؤقتة نظيفة ومحسنة.',
  largeFilesEmptyDesc: 'لا توجد ملفات تطابق الحجم والاسم المحددين.',
  changeFolder: 'غيّر الفولدر',
  duplicatesEmptyTitle: 'لا توجد ملفات مكررة',
  duplicatesEmptyDesc: 'مفيش نسخ متطابقة في الفولدرات دي.',
  uninstallTitle: (count, name) => (count === 1 ? `إزالة ${name}` : `إزالة التطبيقات المحددة (${count})`),
  uninstallDesc: 'إزالة التطبيقات بالكامل مع إعداداتها والكاش والملفات المتبقية',

  storageMap: storageMapAr,
  cleaning: cleaningAr,
  screens: screensAr,
};
