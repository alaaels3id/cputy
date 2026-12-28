// Development only: see ui-preview.html. The sample text here is not part of the app's translations.
import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { LanguageProvider, useLanguage } from '../context/LanguageContext';
import { ThemeProvider, useTheme, type Theme } from '../context/ThemeContext';
import { ActionBar, Button, ByteSize, CheckRow, Dialog, DiskBar, PageHeader, RadioOptions, SegmentedControl, type DiskSegment } from './index';
import '../index.css';

const GB = 1024 ** 3;
const TOTAL = 512 * GB;

type Mode = 'trash' | 'permanent';

const Preview: React.FC = () => {
  const { language, setLanguage, dir } = useLanguage();
  const { theme, setTheme } = useTheme();
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [mode, setMode] = useState<Mode>('trash');
  const [asking, setAsking] = useState(false);
  const say = (en: string, ar: string) => (language === 'ar' ? ar : en);

  const disk: DiskSegment[] = [
    { id: 'system', label: say('System', 'النظام'), bytes: 48 * GB, tone: 'disk-1' },
    { id: 'apps', label: say('Apps', 'التطبيقات'), bytes: 64 * GB, tone: 'disk-2' },
    { id: 'developer', label: say('Developer', 'ملفات المطوّر'), bytes: 58.6 * GB, tone: 'disk-3' },
    { id: 'personal', label: say('Your files', 'ملفاتك'), bytes: 58 * GB, tone: 'disk-4' },
    { id: 'app-data', label: say('App data', 'بيانات التطبيقات'), bytes: 38 * GB, tone: 'disk-5' },
    { id: 'other', label: say('Other', 'أخرى'), bytes: 24.5 * GB, tone: 'disk-6' },
    { id: 'reclaim', label: say('Can be freed', 'ممكن ترجع'), bytes: 20.9 * GB, tone: 'reclaim' },
    { id: 'free', label: say('Free space', 'مساحة فاضية'), bytes: 200 * GB, tone: 'free' },
  ];
  const items = [
    { id: 'derived', name: 'Xcode DerivedData', note: say('Xcode rebuilds it; the next build is slower', 'Xcode يعيد بناءها، وأول build يبقى أبطأ'), bytes: 9.8 * GB },
    { id: 'brew', name: say('Homebrew cache', 'كاش Homebrew'), note: say('Old downloads', 'ملفات تنزيل قديمة'), bytes: 1.8 * GB },
    { id: 'long', name: '~/Library/Application Support/com.example.a-very-long-bundle-identifier.helper/Cache/Cache_Data', bytes: 0.8 * GB },
  ];
  const all = items.reduce((sum, item) => sum + item.bytes, 0);
  const selected = items.reduce((sum, item) => (kept.has(item.id) ? sum : sum + item.bytes), 0);
  const modes = [
    { value: 'trash', label: say('Move to Trash', 'للسلة'), hint: say('The space comes back once the Trash is emptied', 'المساحة ترجع بعد إفراغ السلة') },
    { value: 'permanent', label: say('Delete permanently', 'مسح نهائي'), hint: say('Frees the space now, with no way back', 'المساحة ترجع فورًا، ومفيش رجوع فيها') },
  ] as const;

  return (
    <div
      dir={dir}
      style={{ '--app-font-family': 'var(--font-ui)' } as React.CSSProperties}
      className="h-screen overflow-y-auto flex flex-col bg-ui-ground text-ui-ink font-ui font-ui-regular!"
    >
      <main className="flex-1 flex flex-col gap-6 px-8 py-7">
        <PageHeader
          title={say('Developer junk', 'مخلفات المطوّر')}
          description={say('Build files and packages that are made again when needed', 'ملفات بناء وحزم تتنزّل أو تتبني تاني')}
          actions={
            <>
              <SegmentedControl
                label="Language"
                value={language}
                onChange={setLanguage}
                options={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]}
              />
              <SegmentedControl<Theme>
                label="Theme"
                value={theme}
                onChange={setTheme}
                options={[{ value: 'light', label: say('Light', 'فاتح') }, { value: 'dark', label: say('Dark', 'داكن') }]}
              />
            </>
          }
        />
        <DiskBar detailed segments={disk} totalBytes={TOTAL} label={say('312 of 512 GB used', 'مستخدم 312 من 512 GB')} />
        <DiskBar
          totalBytes={TOTAL}
          label={say('What this screen can free', 'اللي الشاشة دي ممكن ترجّعه')}
          segments={[
            { id: 'used', label: say('Used', 'مستخدم'), bytes: 312 * GB - all, tone: 'disk-4' },
            { id: 'idle', label: say('Not selected', 'غير مختار'), bytes: all - selected, tone: 'reclaim-idle' },
            { id: 'selected', label: say('Selected', 'مختار'), bytes: selected, tone: 'reclaim' },
          ]}
        />
        <section>
          {items.map((item) => (
            <CheckRow
              key={item.id}
              name={item.name}
              note={item.note}
              bytes={item.bytes}
              checked={!kept.has(item.id)}
              onChange={() => setKept((current) => new Set(current).symmetricDifference(new Set([item.id])))}
            />
          ))}
          <CheckRow name="Movies/wedding-video.mp4" note={say('The original: it stays', 'الأصلي، هيفضل مكانه')} bytes={2.3 * GB} checked={false} />
        </section>
        <div className="flex flex-wrap gap-3">
          <Button size="lg">{say('Primary', 'أساسي')}</Button>
          <Button size="lg" variant="secondary">{say('Secondary', 'ثانوي')}</Button>
          <Button size="lg" disabled>{say('Disabled', 'متوقف')}</Button>
          <Button variant="link">{say('Select none', 'إلغاء اختيار الكل')}</Button>
        </div>
      </main>
      <ActionBar
        summary={<>{say('Selected', 'المختار')} <ByteSize bytes={selected} className="text-ui-reclaim-text" /></>}
        note={modes.find((option) => option.value === mode)?.hint}
      >
        <RadioOptions layout="inline" label={say('How to remove', 'طريقة المسح')} options={modes} value={mode} onChange={setMode} />
        <Button size="lg" disabled={selected === 0} onClick={() => setAsking(true)}>{say('Clean', 'نظّف')}</Button>
      </ActionBar>
      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title={<>{say('Clean', 'تنظيف')} <ByteSize bytes={selected} />{say('?', '؟')}</>}
        actions={
          <>
            <Button size="lg" onClick={() => setAsking(false)}>{modes.find((option) => option.value === mode)?.label}</Button>
            <Button size="lg" variant="secondary" onClick={() => setAsking(false)}>{say('Cancel', 'إلغاء')}</Button>
          </>
        }
      >
        <RadioOptions label={say('How to remove', 'طريقة المسح')} options={modes} value={mode} onChange={setMode} />
      </Dialog>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <Preview />
      </LanguageProvider>
    </ThemeProvider>
  </React.StrictMode>
);
