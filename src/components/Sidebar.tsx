import React from 'react';
import {
  Cpu,
  Download,
  FolderPlus,
  HardDrive,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { RepairGuide } from '../types/repair';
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
        {guides.map((guide) => {
          const isActive = guide.id === activeGuideId;
          const isSeed = guide.id === 'spr001-lower-lcd-replacement';
          return (
            <div
              key={guide.id}
              className={`guide-card ${isActive ? 'active' : ''}`}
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
              <div className="guide-card-top">
                <span className="guide-device-chip">
                  <Cpu size={12} />
                  {guide.device.name}
                </span>
                <div className="guide-card-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="icon-btn"
                    title={t.exportJsonTitle}
                    onClick={() => onExportGuide(guide)}
                  >
                    <Download size={13} />
                  </button>
                  {!isSeed && (
                    <button
                      type="button"
                      className="icon-btn danger"
                      title={t.deleteGuideTitle}
                      onClick={() => onDeleteGuide(guide.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
              <div className="guide-card-title">{guide.title}</div>
              <div className="guide-card-meta">
                <span>
                  {guide.steps.length} {t.stepsWord}
                </span>
                <span>•</span>
                <span>
                  {guide.screws.length} {t.screwsWord}
                </span>
                {guide.difficulty && (
                  <>
                    <span>•</span>
                    <span>{translateDifficulty(guide.difficulty, locale)}</span>
                  </>
                )}
              </div>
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
