import { useEffect, useRef, useState } from 'react';
import { ArrowUpTrayIcon, FilmIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { formatBytes } from '@/shared/lib';
import { Button } from '@/shared/ui';
import { MAX_VIDEO_MB, VIDEO_EXTENSIONS, videoProblem } from '../lib/video';

/**
 * The footage of the match: dropped or chosen, previewed, removable.
 * A file the server would refuse (type, size) is refused here, with the reason.
 * @param {Object} props
 * @param {File|null} props.file - The chosen video
 * @param {Function} props.onChange - Called with the file, or null when removed
 * @param {boolean} props.disabled - While the match is being sent
 */
export const VideoDropZone = ({ file, onChange, disabled = false }) => {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  // The preview reads the file in place: nothing is sent yet.
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setPreviewFailed(false);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const choose = files => {
    const chosen = files?.[0];
    if (!chosen || disabled) return;
    const reason = videoProblem(chosen);
    setProblem(reason);
    if (!reason) onChange(chosen);
  };

  const remove = () => {
    setProblem(null);
    onChange(null);
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={VIDEO_EXTENSIONS.map(extension => `.${extension}`).join(',')}
      tabIndex={-1}
      aria-hidden="true"
      className="hidden"
      onChange={event => {
        choose(event.target.files);
        event.target.value = ''; // the same file can be chosen again
      }}
    />
  );

  if (file) {
    return (
      <div className="flex flex-col gap-3">
        {input}
        <div className="overflow-hidden rounded-xl border border-border bg-surface-bg">
          {previewUrl && !previewFailed ? (
            <video
              key={previewUrl}
              src={previewUrl}
              controls
              muted
              playsInline
              preload="metadata"
              className="aspect-video w-full bg-black"
              onError={() => setPreviewFailed(true)}
            />
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 text-center">
              <FilmIcon aria-hidden="true" className="h-8 w-8 text-content-muted" />
              <p className="text-sm text-content-secondary">
                This browser cannot preview this format.
              </p>
              <p className="text-xs text-content-muted">The file will be sent as it is.</p>
            </div>
          )}
          <div className="flex items-center gap-3 border-t border-border px-4 py-3">
            <FilmIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-theme-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-content">{file.name}</p>
              <p className="text-xs text-content-muted tabular-nums">{formatBytes(file.size)}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={XMarkIcon}
              onClick={remove}
              disabled={disabled}
            >
              Remove
            </Button>
          </div>
        </div>
        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
          >
            Choose another video
          </Button>
        </div>
        {problem && (
          <p role="alert" className="text-xs text-theme-error">
            {problem}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        onDragOver={event => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          choose(event.dataTransfer.files);
        }}
        className={`flex min-h-64 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging ? 'border-primary bg-primary-dark' : 'border-border-hover bg-surface-bg'
        } ${problem ? 'border-theme-error-border' : ''}`}
      >
        <ArrowUpTrayIcon aria-hidden="true" className="h-8 w-8 text-content-secondary" />
        <p className="text-base font-semibold text-content">Drop the footage of the match here</p>
        <p className="max-w-prose text-[0.8125rem] text-content-secondary">
          One video of the match, filmed from the side or from a mounted camera.{' '}
          {VIDEO_EXTENSIONS.map(extension => extension.toUpperCase()).join(', ')}, up to{' '}
          {MAX_VIDEO_MB} MB.
        </p>
        {input}
        <Button
          type="button"
          variant="secondary"
          className="mt-3"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
        >
          Choose a video
        </Button>
      </div>
      {problem && (
        <p role="alert" className="text-xs text-theme-error">
          {problem}
        </p>
      )}
    </div>
  );
};
