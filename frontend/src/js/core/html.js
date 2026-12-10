// Pure formatting & safe HTML utilities

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function padIssue(num) {
  return String(num).padStart(3, '0');
}

export function statusPillClass(status) {
  if (status === 'In Progress' || status === 'Upcoming' || status === 'Blog' || status === 'Log') {
    return 'pill pill-progress';
  }
  if (status === 'Next Up') return 'pill pill-next';
  if (status === 'Completed') return 'pill pill-done';
  return 'pill pill-planned';
}

export function swapExtFallback(src) {
  if (/\.png$/i.test(src)) return src.replace(/\.png$/i, '.jpg');
  if (/\.jpe?g$/i.test(src)) return src.replace(/\.jpe?g$/i, '.png');
  return '';
}

export function createLoopingVideo(mp4Src, webmSrc, className = '') {
  const video = document.createElement('video');
  video.autoplay = true;
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('autoplay', '');
  video.setAttribute('loop', '');
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  if (className) video.className = className;

  if (mp4Src) {
    const s1 = document.createElement('source');
    s1.src = mp4Src;
    s1.type = 'video/mp4';
    video.appendChild(s1);
  }
  if (webmSrc) {
    const s2 = document.createElement('source');
    s2.src = webmSrc;
    s2.type = 'video/webm';
    video.appendChild(s2);
  }
  return video;
}
