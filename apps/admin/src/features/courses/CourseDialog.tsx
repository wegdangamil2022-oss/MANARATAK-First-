import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useCourseCopy } from './useCourseCopy';
import { useCourseDraftGuard } from './useCourseDraftGuard';

export interface CourseDialogProps {
  title: string;
  subtitle?: string;
  subtitleDir?: 'ltr' | 'rtl' | 'auto';
  eyebrow?: ReactNode;
  icon?: ReactNode;
  hero?: boolean;
  className?: string;
  children: ReactNode;
  onClose: () => void;
  dirty?: boolean;
}

export function CourseDialog({
  title,
  subtitle,
  subtitleDir = 'auto',
  eyebrow,
  icon,
  hero = false,
  className,
  children,
  onClose,
  dirty = false,
}: CourseDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { tr } = useCourseCopy();
  useCourseDraftGuard(dirty);
  const close = () => {
    if (!dirty || window.confirm(tr('توجد تعديلات غير محفوظة. هل تريد مغادرتها؟', 'Discard unsaved changes?'))) onClose();
  };
  useEffect(() => {
    const prior = document.activeElement;
    const node = dialog.current; node?.showModal();
    const old = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { node?.close(); document.body.style.overflow = old; if (prior instanceof HTMLElement) prior.focus(); };
  }, []);
  const classes = ['course-dialog', hero ? 'course-dialog-hero' : '', className ?? ''].filter(Boolean).join(' ');
  return (
    <dialog
      ref={dialog}
      className={classes}
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); close(); }}
    >
      <header className={hero ? 'course-dialog-hero-header' : undefined}>
        {hero ? (
          <div className="course-dialog-hero-main">
            {icon && <div className="course-dialog-hero-emblem" aria-hidden="true">{icon}</div>}
            <div className="course-dialog-hero-text">
              {eyebrow && <div className="course-dialog-hero-eyebrow">{eyebrow}</div>}
              <h2 id={titleId}>{title}</h2>
              {subtitle && <p className="course-dialog-hero-subtitle" dir={subtitleDir}>{subtitle}</p>}
            </div>
          </div>
        ) : (
          <h2 id={titleId}>{title}</h2>
        )}
        <button
          type="button"
          className={hero ? 'course-dialog-hero-close' : undefined}
          aria-label={tr('إغلاق', 'Close')}
          onClick={close}
        >
          <X size={20} />
        </button>
      </header>
      <div className="course-dialog-body">{children}</div>
    </dialog>
  );
}
