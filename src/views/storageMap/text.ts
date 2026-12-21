import type { Language } from '../../context/LanguageContext';
import type { StorageCategoryId, StorageMeasurement } from '../../types';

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
  used: string;
  free: string;
  ofTotal: string;
  lastScan: (when: string, seconds: number) => string;
  ofUsed: string;
  showItems: string;
  hideItems: string;
  openFolder: string;
  reveal: string;
  back: string;
  loadingFolder: string;
  folderUnreadable: (count: number) => string;
  emptyFolder: string;
  otherSmall: string;
  unmeasuredGrant: string;
  select: (name: string) => string;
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

export const STORAGE_MAP_TEXT: Record<Language, StorageMapText> = {
  en: {
    navLabel: 'Storage Map',
    title: 'Storage Map',
    subtitle: 'Where the space on your startup disk goes: the system, apps, caches, and your own files.',
    scan: 'Analyze Disk',
    rescan: 'Analyze Again',
    scanning: 'Analyzing…',
    emptyTitle: 'See what fills your disk',
    emptyBody: 'CPUTY adds up every folder it can read. It only reads: nothing is moved or deleted. It takes about a minute.',
    used: 'Used',
    free: 'Free',
    ofTotal: 'of',
    lastScan: (when, seconds) => `Analyzed ${when}, in ${seconds} s`,
    ofUsed: 'of used space',
    showItems: 'Show largest items',
    hideItems: 'Hide items',
    openFolder: 'Open folder',
    reveal: 'Reveal',
    back: 'Back',
    loadingFolder: 'Measuring folder…',
    folderUnreadable: (count) => `${count} folder${count === 1 ? '' : 's'} could not be read, so this total is lower than the real one.`,
    emptyFolder: 'Nothing to show in this folder.',
    otherSmall: 'Other',
    unmeasuredGrant: 'Grant Full Disk Access',
    select: (name) => `Select ${name}`,
    selectedSummary: (count, size) => `${count} item${count === 1 ? '' : 's'} selected · ${size}`,
    clearSelection: 'Clear',
    moveToTrash: 'Move to Trash',
    movingToTrash: 'Moving…',
    cancel: 'Cancel',
    confirmTitle: 'Move these items to the Trash?',
    confirmBody: 'You can put them back from the Trash. The space is freed when you empty the Trash.',
    andMore: (count) => `and ${count} more`,
    trashedNotice: (count, size) => `Moved ${count} item${count === 1 ? '' : 's'} (${size}) to the Trash. Empty the Trash to free the space.`,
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
    },
  },
  ar: {
    navLabel: 'خريطة المساحة',
    title: 'خريطة المساحة',
    subtitle: 'المساحة على قرص التشغيل رايحة فين: النظام، والتطبيقات، والكاش، وملفاتك.',
    scan: 'حلّل القرص',
    rescan: 'حلّل تاني',
    scanning: 'جاري التحليل…',
    emptyTitle: 'اعرف إيه اللي مالي القرص',
    emptyBody: 'CPUTY بيجمع حجم كل فولدر يقدر يقراه. بيقرأ بس: مفيش حاجة بتتنقل أو تتمسح. بياخد حوالي دقيقة.',
    used: 'مستخدم',
    free: 'فاضي',
    ofTotal: 'من',
    lastScan: (when, seconds) => `آخر تحليل ${when}، في ${seconds} ثانية`,
    ofUsed: 'من المساحة المستخدمة',
    showItems: 'اعرض أكبر العناصر',
    hideItems: 'اخفي العناصر',
    openFolder: 'افتح الفولدر',
    reveal: 'اعرضه',
    back: 'رجوع',
    loadingFolder: 'جاري قياس الفولدر…',
    folderUnreadable: (count) => `فيه ${count} فولدر ما اتقريش، فالإجمالي ده أقل من الحقيقي.`,
    emptyFolder: 'مفيش حاجة تتعرض في الفولدر ده.',
    otherSmall: 'أخرى',
    unmeasuredGrant: 'فعّل الوصول الكامل للقرص',
    select: (name) => `اختار ${name}`,
    selectedSummary: (count, size) => `${count} عنصر متحدد · ${size}`,
    clearSelection: 'إلغاء التحديد',
    moveToTrash: 'انقل لسلة المهملات',
    movingToTrash: 'جاري النقل…',
    cancel: 'إلغاء',
    confirmTitle: 'تنقل العناصر دي لسلة المهملات؟',
    confirmBody: 'تقدر ترجّعها من سلة المهملات. المساحة بتفضى لما تفضّي السلة.',
    andMore: (count) => `و${count} كمان`,
    trashedNotice: (count, size) => `اتنقل ${count} عنصر (${size}) لسلة المهملات. فضّي السلة عشان المساحة تفضى.`,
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
    },
  },
};
