import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  Download,
  FolderPlus,
  HardDrive,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { RepairGuide } from '../types/repair';
import { SEED_GUIDE_IDS } from '../data/seed-spr001-suite';
import { Locale, translateDifficulty, UI_STRINGS } from '../i18n/translations';

interface SidebarProps {
  guides: RepairGuide[];
  activeGuideId: string;
  locale: Locale;
  storageLabel: string;
  onSelectGuide: (id: string) => void;
  onOpenImport: () => void;
  onExportGuide: (guide: RepairGuide) => void;
  onDeleteGuide: (id: string) => void;
}

interface DeviceGroup {
  key: string;
  label: string;
  modelShort: string;
  guides: RepairGuide[];
}

function difficultyTone(diff: RepairGuide['difficulty']): string {
  switch (diff) {
    case 'Easy':
      return 'easy';
    case 'Moderate':
      return 'moderate';
    case 'Difficult':
    case 'Very Difficult':
      return 'hard';
    default:
      return 'moderate';
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  guides,
  activeGuideId,
  locale,
  storageLabel,
  onSelectGuide,
  onOpenImport,
  onExportGuide,
  onDeleteGuide,
}) => {
  const t = UI_STRINGS[locale];
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Group guides cleanly by device family so adding future consoles stays organized
  const deviceGroups = useMemo<DeviceGroup[]>(() => {
    const map = new Map<string, DeviceGroup>();
    for (const g of guides) {
      const modelCode = g.device.modelId.split(' ')[0] || g.device.modelId;
      const key = `${g.device.name}::${modelCode}`;
      const existing = map.get(key);
      if (existing) {
        existing.guides.push(g);
      } else {
        map.set(key, {
          key,
          label: `${g.device.name} (${modelCode})`,
          modelShort: modelCode,
          guides: [g],
        });
      }
    }
    return Array.from(map.values());
  }, [guides]);

  const toggleGroup = (key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-cta">
        <button type="button" className="btn-primary full-width" onClick={onOpenImport}>
          <FolderPlus size={15} />
          {t.newImportGuide}
        </button>
      </div>

      <div className="sidebar-section-label">
        <span>
          {t.libraryTitle} ({guides.length})
        </span>
      </div>

      <div className="guide-list">
        {deviceGroups.map((group) => {
          const isCollapsed = Boolean(collapsed[group.key]);
          const hasActive = group.guides.some((g) => g.id === activeGuideId);
          return (
            <div key={group.key} className={`device-folder ${hasActive ? 'has-active' : ''}`}>
              <button
                type="button"
                className="device-folder-header"
                onClick={() => toggleGroup(group.key)}
                aria-expanded={!isCollapsed}
              >
                <span className="device-folder-left">
                  {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                  <Cpu size={13} className="device-folder-icon" />
                  <span className="device-folder-name">{group.label}</span>
                </span>
                <span className="device-folder-count mono">{group.guides.length}</span>
              </button>

              {!isCollapsed && (
                <div className="device-folder-items">
                  {group.guides.map((guide) => {
                    const isActive = guide.id === activeGuideId;
                    const isSeed = SEED_GUIDE_IDS.has(guide.id);
                    return (
                      <div
                        key={guide.id}
                        className={`guide-card compact ${isActive ? 'active' : ''}`}
                        onClick={() => onSelectGuide(guide.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectGuide(guide.id);
                          }
                        }}
                      >
                        <div className="guide-card-row-top">
                          <div className="guide-card-title">{guide.title}</div>
                          <div className="guide-card-actions" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="icon-btn"
                              title={t.exportJsonTitle}
                              onClick={() => onExportGuide(guide)}
                            >
                              <Download size={12} />
                            </button>
                            {!isSeed && (
                              <button
                                type="button"
                                className="icon-btn danger"
                                title={t.deleteGuideTitle}
                                onClick={() => onDeleteGuide(guide.id)}
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="guide-card-meta">
                          {guide.difficulty && (
                            <span className={`diff-badge diff-${difficultyTone(guide.difficulty)}`}>
                              {translateDifficulty(guide.difficulty, locale)}
                            </span>
                          )}
                          <span>
                            {guide.steps.length} {t.stepsWord}
                          </span>
                          <span>•</span>
                          <span>
                            {guide.screws.length} {t.screwsWord}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="sidebar-footer">
        <div className="footer-row">
          <HardDrive size={13} />
          <span>{storageLabel}</span>
        </div>
        <div className="footer-row muted">
          <ShieldCheck size={13} />
          <span>{t.localFirstBadge}</span>
        </div>
      </div>
    </aside>
  );
};
