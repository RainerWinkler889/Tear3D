import React from 'react';
import {
  Cpu,
  Download,
  FolderPlus,
  HardDrive,
  Layers,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { RepairGuide } from '../types/repair';

interface SidebarProps {
  guides: RepairGuide[];
  activeGuideId: string;
  storageLabel: string;
  onSelectGuide: (id: string) => void;
  onOpenImport: () => void;
  onExportGuide: (guide: RepairGuide) => void;
  onDeleteGuide: (id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  guides,
  activeGuideId,
  storageLabel,
  onSelectGuide,
  onOpenImport,
  onExportGuide,
  onDeleteGuide,
}) => {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">
          <Layers size={18} />
        </div>
        <div>
          <div className="brand-title">Tear3D</div>
          <div className="brand-sub">3D Repair Workbench</div>
        </div>
      </div>

      <div className="sidebar-cta">
        <button type="button" className="btn-primary full-width" onClick={onOpenImport}>
          <FolderPlus size={15} />
          New / Import Guide
        </button>
      </div>

      <div className="sidebar-section-label">
        <span>Device &amp; Guide Library ({guides.length})</span>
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
                    title="Export repair-schema.json"
                    onClick={() => onExportGuide(guide)}
                  >
                    <Download size={13} />
                  </button>
                  {!isSeed && (
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Delete guide"
                      onClick={() => onDeleteGuide(guide.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
              <div className="guide-card-title">{guide.title}</div>
              <div className="guide-card-meta">
                <span>{guide.steps.length} steps</span>
                <span>•</span>
                <span>{guide.screws.length} screws</span>
                {guide.difficulty && (
                  <>
                    <span>•</span>
                    <span>{guide.difficulty}</span>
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
          <span>Local-first · Zero telemetry</span>
        </div>
      </div>
    </aside>
  );
};
