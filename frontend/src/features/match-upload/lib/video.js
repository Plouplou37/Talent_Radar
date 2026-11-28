// What the server accepts (backend/app/core/config.py): checked here first, so
// that a wrong file is refused before it is sent.
export const VIDEO_EXTENSIONS = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'];
export const MAX_VIDEO_MB = 500;
export const MAX_VIDEO_BYTES = MAX_VIDEO_MB * 1024 * 1024;

export const extensionOf = name => {
  const found = /\.([^.]+)$/.exec(name || '');
  return found ? found[1].toLowerCase() : '';
};

/** Why this file cannot be sent, or null when it can. */
export const videoProblem = file => {
  if (!file) return null;
  if (!VIDEO_EXTENSIONS.includes(extensionOf(file.name))) {
    return `This file is not a video we read. Accepted: ${VIDEO_EXTENSIONS.join(', ')}.`;
  }
  if (file.size === 0) return 'This video file is empty.';
  if (file.size > MAX_VIDEO_BYTES) return `This video is over the limit of ${MAX_VIDEO_MB} MB.`;
  return null;
};

/** Today as the date field writes it (YYYY-MM-DD), in the browser's own day. */
export const todayLocal = () => {
  const now = new Date();
  const pad = value => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};
