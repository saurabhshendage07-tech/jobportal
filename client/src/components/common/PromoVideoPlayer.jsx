import React, { useEffect, useRef, useState } from 'react';

const LEGACY_SAMPLE_VIDEO_URL =
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
export const BUILTIN_PROMO_VIDEO_URL = 'builtin://nexthire-overview';

const getEmbedUrl = (url) => {
  if (!url) return null;
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (ytMatch) {
    const id = ytMatch[1];
    return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&rel=0`;
  }
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&muted=1&loop=1`;
  }
  return null;
};

const drawRoundedRect = (ctx, x, y, width, height, radius) => {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);

const renderPromoFrame = (ctx, elapsedSeconds, titleText) => {
  const W = 1280;
  const H = 720;
  const totalDuration = 60;
  const loopTime = elapsedSeconds % totalDuration;
  const sceneIndex = Math.floor(loopTime / 15);
  const sceneTime = loopTime % 15;
  const intro = easeOut(sceneTime / 0.85);

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#071526');
  grad.addColorStop(0.55, '#0f2a4a');
  grad.addColorStop(1, '#163d6b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle animated ambient glow circles
  const driftX = Math.sin(loopTime * 0.45) * 40;
  const driftY = Math.cos(loopTime * 0.35) * 28;
  const glow1 = ctx.createRadialGradient(980 + driftX, 170 + driftY, 10, 980 + driftX, 170 + driftY, 320);
  glow1.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
  glow1.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(220 - driftX, 560 - driftY, 10, 220 - driftX, 560 - driftY, 280);
  glow2.addColorStop(0, 'rgba(37, 99, 235, 0.22)');
  glow2.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Top Header Bar (Brand + Scene Indicator)
  drawRoundedRect(ctx, 56, 42, 46, 46, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.fillStyle = '#071526';
  ctx.font = 'bold 26px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 79, 66);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('NextHire', 116, 60);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 14px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('VERIFIED RECRUITMENT & WORKFORCE PLATFORM', 116, 82);

  // Live Playing Badge
  drawRoundedRect(ctx, 1020, 48, 204, 34, 17);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.stroke();
  const pulse = 0.5 + 0.5 * Math.sin(loopTime * 4);
  ctx.beginPath();
  ctx.arc(1042, 65, 5, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(34, 197, 94, ${0.55 + 0.45 * pulse})`;
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 14px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(`SCENE ${sceneIndex + 1} OF 4 • OVERVIEW`, 1058, 66);

  ctx.save();
  ctx.globalAlpha = intro;
  const slideOffset = (1 - intro) * 28;

  if (sceneIndex === 0) {
    // Scene 1: Platform Hero Overview
    drawRoundedRect(ctx, 72, 145 + slideOffset, 270, 34, 17);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('INTELLIGENT RECRUITMENT', 94, 163 + slideOffset);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 46px system-ui, -apple-system, Segoe UI, sans-serif';
    const heading = (titleText || 'Discover the Future of Intelligent Recruitment').slice(0, 44);
    ctx.fillText(heading.slice(0, 24), 72, 235 + slideOffset);
    if (heading.length > 24) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(heading.slice(24).trim(), 72, 292 + slideOffset);
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 22px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Connect verified employers, pre-screened candidates,', 72, 355 + slideOffset);
    ctx.fillText('and smart workforce attendance in one unified suite.', 72, 388 + slideOffset);

    const pills = [
      { title: '100% Verified', sub: 'GST & Identity Screened', x: 72, color: '#22c55e' },
      { title: 'Mobile + OTP', sub: 'Passwordless Fast Login', x: 355, color: '#38bdf8' },
      { title: 'Smart ATS', sub: 'End-to-End Hiring Flow', x: 638, color: '#a855f7' },
    ];
    pills.forEach((p, i) => {
      const pAnim = easeOut((sceneTime - 0.35 - i * 0.2) / 0.6);
      ctx.save();
      ctx.globalAlpha = pAnim;
      drawRoundedRect(ctx, p.x, 455 + (1 - pAnim) * 20, 255, 118, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x + 30, 492 + (1 - pAnim) * 20, 8, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 21px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(p.title, p.x + 50, 493 + (1 - pAnim) * 20);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '400 16px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(p.sub, p.x + 22, 536 + (1 - pAnim) * 20);
      ctx.restore();
    });

    // Right preview dashboard card
    drawRoundedRect(ctx, 935, 175 + slideOffset, 285, 398, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = '#0f2a4a';
    ctx.font = 'bold 20px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Live Hiring Pulse', 965, 222 + slideOffset);

    const bars = [0.85, 0.68, 0.92, 0.76];
    const barLabels = ['Verified Jobs', 'Active Seekers', 'Shortlisted', 'Attendance'];
    bars.forEach((ratio, idx) => {
      const y = 270 + idx * 70 + slideOffset;
      ctx.fillStyle = '#475569';
      ctx.font = '600 15px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(barLabels[idx], 965, y);
      drawRoundedRect(ctx, 965, y + 16, 225, 14, 7);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      const fillRatio = ratio * easeOut((sceneTime - 0.4 - idx * 0.15) / 0.8);
      drawRoundedRect(ctx, 965, y + 16, Math.max(14, 225 * fillRatio), 14, 7);
      ctx.fillStyle = idx % 2 === 0 ? '#0284c7' : '#0f2a4a';
      ctx.fill();
    });
  } else if (sceneIndex === 1) {
    // Scene 2: Verified Job Discovery & 1-Click Apply
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('STEP 1 • FOR CANDIDATES / SEEKERS', 72, 152 + slideOffset);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Search Verified Roles & Apply Instantly', 72, 206 + slideOffset);

    // Search Bar Mockup
    drawRoundedRect(ctx, 72, 250 + slideOffset, 1136, 74, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    const searchSample = 'Senior Full Stack Engineer • Bengaluru • Remote';
    const typedLen = Math.min(searchSample.length, Math.floor(sceneTime * 11));
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 22px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(searchSample.slice(0, typedLen) + (Math.floor(sceneTime * 2) % 2 === 0 ? '|' : ''), 104, 288 + slideOffset);

    drawRoundedRect(ctx, 1020, 263 + slideOffset, 170, 48, 10);
    ctx.fillStyle = '#0f2a4a';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Find Jobs', 1105, 288 + slideOffset);
    ctx.textAlign = 'left';

    const jobs = [
      {
        title: 'Senior Full Stack Engineer',
        company: 'Apex Global Technologies',
        salary: '₹16.0L - ₹24.0L / yr',
        tag: 'REMOTE • FEATURED',
        x: 72,
      },
      {
        title: 'Lead UI/UX Product Designer',
        company: 'Apex Global Technologies',
        salary: '₹14.0L - ₹20.0L / yr',
        tag: 'HYBRID • VERIFIED',
        x: 655,
      },
    ];
    jobs.forEach((job, i) => {
      const cardAnim = easeOut((sceneTime - 0.6 - i * 0.35) / 0.7);
      ctx.save();
      ctx.globalAlpha = cardAnim;
      const cy = 365 + (1 - cardAnim) * 24;
      drawRoundedRect(ctx, job.x, cy, 553, 210, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      drawRoundedRect(ctx, job.x + 26, cy + 26, 178, 28, 14);
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      ctx.fillStyle = '#0369a1';
      ctx.font = 'bold 13px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(job.tag, job.x + 40, cy + 41);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(job.title, job.x + 26, cy + 88);

      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(`${job.company}  ✓`, job.x + 26, cy + 122);

      ctx.fillStyle = '#15803d';
      ctx.font = 'bold 20px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(job.salary, job.x + 26, cy + 168);

      drawRoundedRect(ctx, job.x + 375, cy + 144, 152, 42, 10);
      ctx.fillStyle = '#0284c7';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('1-Click Apply', job.x + 451, cy + 166);
      ctx.textAlign = 'left';
      ctx.restore();
    });
  } else if (sceneIndex === 2) {
    // Scene 3: Employer ATS & Interview Scheduling
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('STEP 2 • FOR JOB POSTERS / EMPLOYERS', 72, 152 + slideOffset);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Smart ATS Screening & Live Interviews', 72, 206 + slideOffset);

    const stages = [
      { name: 'Applied', count: '48', color: '#64748b' },
      { name: 'Under Review', count: '19', color: '#0284c7' },
      { name: 'Shortlisted', count: '8', color: '#7c3aed' },
      { name: 'Interview Set', count: '4', color: '#16a34a' },
    ];

    stages.forEach((st, i) => {
      const sx = 72 + i * 290;
      const active = Math.floor(sceneTime / 2.2) % 4 >= i;
      drawRoundedRect(ctx, sx, 265 + slideOffset, 266, 130, 16);
      ctx.fillStyle = active ? '#ffffff' : 'rgba(255,255,255,0.12)';
      ctx.fill();

      ctx.fillStyle = active ? st.color : '#cbd5e1';
      ctx.font = 'bold 18px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(st.name, sx + 24, 304 + slideOffset);

      ctx.fillStyle = active ? '#0f172a' : '#ffffff';
      ctx.font = '800 44px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(st.count, sx + 24, 355 + slideOffset);
    });

    // Interview Invite Preview Card
    drawRoundedRect(ctx, 72, 435 + slideOffset, 1136, 148, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(135, 509 + slideOffset, 32, 0, Math.PI * 2);
    ctx.fillStyle = '#dcfce7';
    ctx.fill();
    ctx.fillStyle = '#15803d';
    ctx.font = 'bold 26px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', 135, 510 + slideOffset);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Technical Interview Scheduled — Rahul Sharma', 192, 488 + slideOffset);
    ctx.fillStyle = '#475569';
    ctx.font = '500 18px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Online Video Round • 60 Minutes • Real-time Email & In-App Notification Sent', 192, 526 + slideOffset);
  } else {
    // Scene 4: Biometric Attendance & Call to Action
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('STEP 3 • WORKFORCE ATTENDANCE & SECURITY', 72, 152 + slideOffset);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Biometric Face Scan & PIN Attendance', 72, 206 + slideOffset);

    // Biometric Scan Widget
    drawRoundedRect(ctx, 72, 260 + slideOffset, 540, 315, 20);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const scanCenterX = 225;
    const scanCenterY = 415 + slideOffset;
    ctx.beginPath();
    ctx.arc(scanCenterX, scanCenterY, 82, 0, Math.PI * 2);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.stroke();

    const scanY = scanCenterY - 65 + ((Math.sin(loopTime * 3) + 1) / 2) * 130;
    ctx.beginPath();
    ctx.moveTo(scanCenterX - 70, scanY);
    ctx.lineTo(scanCenterX + 70, scanY);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 20px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Liveness Score: 98%', 345, 370 + slideOffset);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 17px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('✓ Camera Face Check-In', 345, 412 + slideOffset);
    ctx.fillText('✓ 4-Digit PIN Fallback', 345, 446 + slideOffset);
    ctx.fillText('✓ Audit-Ready Logs', 345, 480 + slideOffset);

    // CTA Card
    drawRoundedRect(ctx, 648, 260 + slideOffset, 560, 315, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = '#0f2a4a';
    ctx.font = '800 34px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Ready to Start Hiring', 690, 330 + slideOffset);
    ctx.fillText('or Land Your Next Role?', 690, 376 + slideOffset);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 19px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('Passwordless Mobile + OTP Sign In for', 690, 430 + slideOffset);
    ctx.fillText('Admin, Seeker & Job Poster accounts.', 690, 460 + slideOffset);

    drawRoundedRect(ctx, 690, 496 + slideOffset, 270, 52, 12);
    ctx.fillStyle = '#0284c7';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Join NextHire Today →', 825, 523 + slideOffset);
    ctx.textAlign = 'left';
  }

  ctx.restore();

  // Bottom Video Timeline Progress Bar inside frame
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(0, H - 8, W, 8);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, H - 8, (loopTime / totalDuration) * W, 8);
};

const PromoVideoPlayer = ({ videoUrl, posterUrl, title }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const isPausedRef = useRef(false);
  const elapsedRef = useRef(0);

  const normalizedUrl = (videoUrl || '').trim();
  const embedUrl = getEmbedUrl(normalizedUrl);
  const isLegacyOrBuiltin =
    !normalizedUrl ||
    normalizedUrl === BUILTIN_PROMO_VIDEO_URL ||
    normalizedUrl === LEGACY_SAMPLE_VIDEO_URL;

  const [useBuiltinStream, setUseBuiltinStream] = useState(isLegacyOrBuiltin);
  const [canCaptureStream, setCanCaptureStream] = useState(true);

  useEffect(() => {
    setUseBuiltinStream(isLegacyOrBuiltin);
  }, [isLegacyOrBuiltin]);

  // Guard external MP4/WebM URLs: if they fail to buffer metadata within 4s, switch to built-in video
  useEffect(() => {
    if (useBuiltinStream || embedUrl) return undefined;
    const timer = setTimeout(() => {
      const el = videoRef.current;
      if (el && el.readyState < 2) {
        setUseBuiltinStream(true);
      }
    }, 4000);
    return () => clearTimeout(timer);
  }, [useBuiltinStream, embedUrl, normalizedUrl]);

  // Built-in Canvas -> MediaStream attached to <video autoPlay muted playsInline controls>
  useEffect(() => {
    if (!useBuiltinStream || embedUrl) return undefined;

    const canvas = canvasRef.current;
    const videoEl = videoRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    // Draw initial frame right away
    renderPromoFrame(ctx, elapsedRef.current, title);

    let stream = null;
    const supportsCapture = typeof canvas.captureStream === 'function';
    setCanCaptureStream(supportsCapture);

    if (supportsCapture && videoEl) {
      stream = canvas.captureStream(30);
      videoEl.srcObject = stream;
      videoEl.muted = true;
      videoEl.playsInline = true;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    }

    let rafId = null;
    let lastTimestamp = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.1, (now - lastTimestamp) / 1000);
      lastTimestamp = now;

      if (!isPausedRef.current) {
        elapsedRef.current += dt;
        renderPromoFrame(ctx, elapsedRef.current, title);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (videoEl && videoEl.srcObject) {
        videoEl.srcObject = null;
      }
    };
  }, [useBuiltinStream, embedUrl, title]);

  if (embedUrl) {
    return (
      <div className="ratio ratio-16x9">
        <iframe
          src={embedUrl}
          title={title || 'NextHire Promotional Video'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ border: 0 }}
        />
      </div>
    );
  }

  if (!useBuiltinStream) {
    return (
      <video
        key={normalizedUrl}
        ref={videoRef}
        src={normalizedUrl}
        poster={
          posterUrl ||
          'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80'
        }
        autoPlay
        muted
        loop
        playsInline
        controls
        preload="auto"
        onError={() => setUseBuiltinStream(true)}
      >
        Your browser does not support the video tag.
      </video>
    );
  }

  return (
    <div className="position-relative w-100" style={{ aspectRatio: '16 / 9', backgroundColor: '#071526' }}>
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className={canCaptureStream ? 'd-none' : 'w-100 h-100 d-block'}
        style={{ objectFit: 'cover' }}
      />
      {canCaptureStream && (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          controls
          className="w-100 h-100 d-block"
          style={{ objectFit: 'cover' }}
          onPlay={() => {
            isPausedRef.current = false;
          }}
          onPause={() => {
            isPausedRef.current = true;
          }}
        />
      )}
    </div>
  );
};

export default PromoVideoPlayer;
