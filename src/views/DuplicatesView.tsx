import React, { useState } from 'react';
import { CleanScreen, type CleanScreenContext } from '../components/CleanScreen';
import { RevealButton } from '../components/RevealButton';
import { useLanguage } from '../context/LanguageContext';
import type { DuplicateGroup } from '../types';
import { Button, CheckRow, EmptyState, HEADING_COLOR } from '../ui';
import { formatPath } from '../utils/formatters';
import { withIds } from '../utils/selection';

interface DuplicatesViewProps extends CleanScreenContext {
  groups: DuplicateGroup[];
  /** The folder the copies were searched in, when the user picked one. */
  folder: string | null;
  onScanFolder: (folder: string) => void;
}

/** The copy that always stays, so cleaning never removes the last one. */
function keptPath(group: DuplicateGroup): string {
  return (group.files.find((file) => file.isOriginal) ?? group.files[0]).path;
}

/** Identical files. Mount it anew for each scan. */
export const DuplicatesView: React.FC<DuplicatesViewProps> = ({ groups, folder, onScanFolder, ...context }) => {
  const { t, text: { cleaning: text } } = useLanguage();
  const copies = groups.flatMap((group) => {
    const kept = keptPath(group);
    return group.files
      .filter((file) => file.path !== kept)
      .map((file) => ({ path: file.path, size: group.size, selectedAtFirst: file.selectedForDeletion }));
  });
  const [selectedPaths, setSelectedPaths] = useState(
    () => new Set(copies.filter((copy) => copy.selectedAtFirst).map((copy) => copy.path))
  );

  const chooseFolder = async () => {
    const chosen = await window.cputyAPI?.selectFolderDialog();
    if (chosen) onScanFolder(chosen);
  };

  return (
    <CleanScreen
      {...context}
      title={t('duplicateFinder')}
      description={folder ? text.duplicatesIn(`\u2066${formatPath(folder)}\u2069`) : text.duplicatesDescription}
      available={copies}
      selected={copies.filter((copy) => selectedPaths.has(copy.path))}
      onSelectAll={(selected) => setSelectedPaths((current) => withIds(current, copies.map((copy) => copy.path), selected))}
      scanButton={
        <Button variant="secondary" disabled={context.isScanning || context.isCleaning} onClick={chooseFolder}>
          {context.isScanning ? text.scanning : folder ? t('changeFolder') : t('chooseFolderToScan')}
        </Button>
      }
    >
      {groups.length === 0 ? (
        <EmptyState
          title={context.isScanning ? text.scanning : t('duplicatesEmptyTitle')}
          hint={context.isScanning ? undefined : t('duplicatesEmptyDesc')}
        />
      ) : (
        groups.map((group) => {
          const kept = keptPath(group);
          return (
            <section key={group.hash}>
              <h2 className={`mb-2 text-[17px] font-ui-bold wrap-anywhere ${HEADING_COLOR}`}>
                <bdi>{group.files[0].name}</bdi>
              </h2>
              <ul>
                {group.files.map((file) => (
                  <li key={file.path}>
                    <CheckRow
                      name={formatPath(file.path)}
                      note={file.path === kept ? text.original : text.copy}
                      bytes={group.size}
                      checked={file.path !== kept && selectedPaths.has(file.path)}
                      onChange={
                        file.path === kept
                          ? undefined
                          : (selected) => setSelectedPaths((current) => withIds(current, [file.path], selected))
                      }
                      actions={<RevealButton path={file.path} />}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </CleanScreen>
  );
};
