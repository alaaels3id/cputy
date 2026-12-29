import { binAr, binEn, isWin, toBinAr } from './platform';
import type { StorageCategoryId, StorageMeasurement } from '../types';

/** The storage map's own text. Both languages must define every key (the type enforces it). */
interface StorageMapText {
  navLabel: string;
  title: string;
  subtitle: string;
  scan: string;
  rescan: string;
  scanning: string;
  emptyTitle: string;
  emptyBody: string;
  free: string;
  lastScan: (when: string, seconds: number) => string;
  openFolder: string;
  homeFolder: string;
  back: string;
  loadingFolder: string;
  folderUnreadable: (count: number) => string;
  emptyFolder: string;
  /** Everything too small for a square of its own. */
  otherSmall: string;
  asSquares: string;
  asList: string;
  layout: string;
  sizeHint: string;
  /** Explains the small number under each category. */
  growthHint: (when: string) => string;
  viewOnly: string;
  usedOf: (used: string, total: string) => string;
  unmeasuredGrant: string;
  selectedSummary: (count: number, size: string) => string;
  clearSelection: string;
  moveToTrash: string;
  movingToTrash: string;
  cancel: string;
  confirmTitle: string;
  confirmBody: string;
  andMore: (count: number) => string;
  trashedNotice: (count: number, size: string) => string;
  trashErrors: (count: number) => string;
  dismiss: string;
  measurement: Record<StorageMeasurement, string>;
  categories: Record<StorageCategoryId, { name: string; description: string }>;
}

/** Windows keeps these in other places than macOS. */
const windowsCategoriesEn: Partial<StorageMapText['categories']> = {
  system_data: { name: 'Windows', description: 'The Windows folder: the system itself, its updates, and its drivers.' },
  applications: { name: 'Applications', description: 'Installed apps: Program Files and the apps installed only for you.' },
  developer: { name: 'Developer', description: 'Package manager caches and developer tools (npm, Gradle, Cargo, Docker…).' },
  app_data: { name: 'App data', description: 'What apps keep for themselves: AppData and ProgramData.' },
  device_backups: { name: 'iPhone & iPad backups', description: 'Device backups made by iTunes or Apple Devices.' },
  icloud: { name: 'iCloud Drive', description: 'iCloud Drive files stored on this computer.' },
  photos: { name: 'Pictures', description: 'Your Pictures folder.' },
  trash: { name: 'Recycle Bin', description: 'Items in the Recycle Bin. Emptying it frees this space.' },
  unmeasured: { name: 'Hidden or unmeasured', description: 'Used space CPUTY could not attribute: folders Windows protects, other users, page and hibernation files, and restore points.' },
};

export const storageMapEn: StorageMapText = {
  navLabel: 'Storage Map',
  title: 'Storage Map',
  subtitle: 'Where the space on your startup disk goes: the system, apps, caches, and your own files.',
  scan: 'Analyze Disk',
  rescan: 'Analyze Again',
  scanning: 'Analyzing…',
  emptyTitle: 'See what fills your disk',
  emptyBody: 'CPUTY adds up every folder it can read. It only reads: nothing is moved or deleted. It takes about a minute.',
  free: 'Free',
  lastScan: (when, seconds) => `Analyzed ${when}, in ${seconds} s`,
  openFolder: 'Open folder',
  homeFolder: 'Home folder',
  back: 'Back',
  loadingFolder: 'Measuring folder…',
  folderUnreadable: (count) => `${count} folder${count === 1 ? '' : 's'} could not be read, so this total is lower than the real one.`,
  emptyFolder: 'Nothing to show in this folder.',
  otherSmall: 'Everything else',
  asSquares: 'Squares',
  asList: 'List',
  layout: 'Show items as',
  sizeHint: `Each square is as big as the space it takes. ${isWin ? 'Ctrl' : '⌘'}-click selects several.`,
  growthHint: (when) => `The small number is the change since ${when}.`,
  viewOnly: 'view only',
  usedOf: (used, total) => `${used} of ${total} used`,
  unmeasuredGrant: 'Grant Full Disk Access',
  selectedSummary: (count, size) => `${count} item${count === 1 ? '' : 's'} selected · ${size}`,
  clearSelection: 'Clear',
  moveToTrash: `Move to ${binEn}`,
  movingToTrash: 'Moving…',
  cancel: 'Cancel',
  confirmTitle: `Move these items to the ${binEn}?`,
  confirmBody: `You can put them back from the ${binEn}. The space is freed when you empty it.`,
  andMore: (count) => `and ${count} more`,
  trashedNotice: (count, size) => `Moved ${count} item${count === 1 ? '' : 's'} (${size}) to the ${binEn}. Empty it to free the space.`,
  trashErrors: (count) => `${count} item${count === 1 ? '' : 's'} could not be moved.`,
  dismiss: 'Dismiss',
  measurement: {
    volume: 'From the volume',
    walked: 'Measured',
    partial: 'Partly measured',
    remainder: 'Remainder',
  },
  categories: {
    macos: { name: 'macOS', description: "The operating system's own volumes: System, Preboot, and Recovery. Managed by macOS." },
    virtual_memory: { name: 'Virtual memory', description: 'Swap and the sleep image. Grows with memory pressure and shrinks after a restart.' },
    system_data: { name: 'System data', description: 'Data macOS keeps on your disk: downloaded system assets, databases, and update files.' },
    applications: { name: 'Applications', description: 'Installed apps in Applications.' },
    developer: { name: 'Developer', description: 'Xcode and command line tools, simulators, Homebrew, and package manager caches (npm, Gradle, Cargo…).' },
    caches: { name: 'Caches & logs', description: 'Caches, temporary files, and logs. Apps can rebuild these.' },
    app_data: { name: 'App data', description: 'What apps keep for themselves: Application Support, Containers, and Group Containers.' },
    mail_messages: { name: 'Mail & Messages', description: 'Mail and Messages, including attachments.' },
    device_backups: { name: 'iPhone & iPad backups', description: 'Device backups made by Finder.' },
    icloud: { name: 'iCloud Drive', description: 'iCloud Drive files stored on this Mac.' },
    photos: { name: 'Pictures', description: 'Your Pictures folder, including the Photos library.' },
    personal: { name: 'Your files', description: 'Everything else in your home folder: documents, downloads, projects, videos…' },
    trash: { name: 'Trash', description: 'Items in the Trash. Emptying it frees this space.' },
    unmeasured: {
      name: 'Hidden or unmeasured',
      description: 'Used space CPUTY could not attribute: folders macOS keeps private, other users, snapshots, and purgeable space.',
    },
    ...(isWin ? windowsCategoriesEn : {}),
  },
};

const windowsCategoriesAr: Partial<StorageMapText['categories']> = {
  system_data: { name: 'Windows', description: 'فولدر Windows: النظام نفسه، وتحديثاته، والـ drivers.' },
  applications: { name: 'التطبيقات', description: 'التطبيقات المثبّتة: Program Files والتطبيقات المثبّتة ليك إنت بس.' },
  developer: { name: 'أدوات المطوّرين', description: 'كاش مديري الحزم وأدوات المطوّرين (npm، Gradle، Cargo، Docker…).' },
  app_data: { name: 'بيانات التطبيقات', description: 'اللي التطبيقات بتحتفظ بيه لنفسها: AppData وProgramData.' },
  device_backups: { name: 'نسخ iPhone وiPad', description: 'النسخ الاحتياطية للأجهزة اللي اتعملت من iTunes أو Apple Devices.' },
  icloud: { name: 'iCloud Drive', description: 'ملفات iCloud Drive المحفوظة على الجهاز ده.' },
  photos: { name: 'الصور', description: 'فولدر Pictures.' },
  trash: { name: 'سلة المحذوفات', description: 'العناصر اللي في سلة المحذوفات. لما تفضّيها المساحة دي بترجع.' },
  unmeasured: { name: 'مخفي أو مش متقاس', description: 'مساحة مستخدمة CPUTY ما قدرش يحدد صاحبها: فولدرات Windows بيحميها، ومستخدمين تانيين، وملفات الـ swap والسكون، ونقط الاستعادة.' },
};

export const storageMapAr: StorageMapText = {
  navLabel: 'خريطة المساحة',
  title: 'خريطة المساحة',
  subtitle: 'المساحة على قرص التشغيل رايحة فين: النظام، والتطبيقات، والكاش، وملفاتك.',
  scan: 'حلّل القرص',
  rescan: 'حلّل تاني',
  scanning: 'جاري التحليل…',
  emptyTitle: 'اعرف إيه اللي مالي القرص',
  emptyBody: 'CPUTY بيجمع حجم كل فولدر يقدر يقراه. بيقرأ بس: مفيش حاجة بتتنقل أو تتمسح. بياخد حوالي دقيقة.',
  free: 'فاضي',
  lastScan: (when, seconds) => `آخر تحليل ${when}، في ${seconds} ثانية`,
  openFolder: 'افتح الفولدر',
  homeFolder: 'فولدر الـ home',
  back: 'رجوع',
  loadingFolder: 'جاري قياس الفولدر…',
  folderUnreadable: (count) => `فيه ${count} فولدر ما اتقريش، فالإجمالي ده أقل من الحقيقي.`,
  emptyFolder: 'مفيش حاجة تتعرض في الفولدر ده.',
  otherSmall: 'الباقي',
  asSquares: 'مربعات',
  asList: 'قائمة',
  layout: 'طريقة العرض',
  sizeHint: `كل مربع حجمه على قد مساحته. ${isWin ? 'Ctrl' : '⌘'} مع الضغط بيختار أكتر من واحد.`,
  growthHint: (when) => `الرقم الصغير هو التغيّر من ${when}.`,
  viewOnly: 'للعرض فقط',
  usedOf: (used, total) => `مستخدم ${used} من ${total}`,
  unmeasuredGrant: 'فعّل الوصول الكامل للقرص',
  selectedSummary: (count, size) => `${count} عنصر متحدد · ${size}`,
  clearSelection: 'إلغاء التحديد',
  moveToTrash: `انقل ${toBinAr}`,
  movingToTrash: 'جاري النقل…',
  cancel: 'إلغاء',
  confirmTitle: `تنقل العناصر دي ${toBinAr}؟`,
  confirmBody: `تقدر ترجّعها من ${binAr}. المساحة بتفضى لما تفضّيها.`,
  andMore: (count) => `و${count} كمان`,
  trashedNotice: (count, size) => `اتنقل ${count} عنصر (${size}) ${toBinAr}. فضّيها عشان المساحة تفضى.`,
  trashErrors: (count) => `${count} عنصر ما اتنقلش.`,
  dismiss: 'إخفاء',
  measurement: {
    volume: 'من الـ volume',
    walked: 'متقاس',
    partial: 'متقاس جزئياً',
    remainder: 'الباقي',
  },
  categories: {
    macos: { name: 'macOS', description: 'الـ volumes الخاصة بنظام التشغيل: System، Preboot، Recovery. بيديرها macOS.' },
    virtual_memory: { name: 'الذاكرة الافتراضية', description: 'ملفات الـ swap وصورة السكون. بتكبر مع ضغط الذاكرة وبتصغر بعد إعادة التشغيل.' },
    system_data: { name: 'بيانات النظام', description: 'بيانات macOS بيحتفظ بيها على القرص: ملفات النظام اللي بتتحمّل، وقواعد البيانات، وملفات التحديث.' },
    applications: { name: 'التطبيقات', description: 'التطبيقات المتثبتة في Applications.' },
    developer: { name: 'أدوات المطوّرين', description: 'Xcode وأدوات سطر الأوامر، والـ simulators، وHomebrew، وكاش مديري الحزم (npm، Gradle، Cargo…).' },
    caches: { name: 'الكاش والسجلات', description: 'الكاش والملفات المؤقتة والسجلات. التطبيقات تقدر تعمل الحاجات دي تاني.' },
    app_data: { name: 'بيانات التطبيقات', description: 'اللي التطبيقات بتحتفظ بيه لنفسها: Application Support، Containers، Group Containers.' },
    mail_messages: { name: 'البريد والرسائل', description: 'تطبيقات Mail و Messages، ومعاهم المرفقات.' },
    device_backups: { name: 'نسخ iPhone وiPad', description: 'النسخ الاحتياطية للأجهزة اللي اتعملت من Finder.' },
    icloud: { name: 'iCloud Drive', description: 'ملفات iCloud Drive المحفوظة على الماك ده.' },
    photos: { name: 'الصور', description: 'فولدر Pictures، ومعاه مكتبة Photos.' },
    personal: { name: 'ملفاتك', description: 'كل حاجة تانية في فولدر الـ home: المستندات، والتنزيلات، والمشاريع، والفيديوهات…' },
    trash: { name: 'سلة المهملات', description: 'العناصر اللي في سلة المهملات. لما تفضّيها المساحة دي بترجع.' },
    unmeasured: {
      name: 'مخفي أو مش متقاس',
      description: 'مساحة مستخدمة CPUTY ما قدرش يحدد صاحبها: فولدرات macOS بيخليها خاصة، ومستخدمين تانيين، وsnapshots، ومساحة قابلة للتحرير.',
    },
    ...(isWin ? windowsCategoriesAr : {}),
  },
};
