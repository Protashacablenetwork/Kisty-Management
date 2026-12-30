import React, { useEffect, useRef, useState, useCallback } from 'react';

export type BottomNavKey = 'board' | 'members' | 'deposit' | 'profit' | 'menu';

interface BottomNavProps {
  activeKey: BottomNavKey;
  onBoard: () => void;
  onMembers: () => void;
  onDeposit: () => void;
  onProfit: () => void;
  onMenu: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeKey,
  onBoard,
  onMembers,
  onDeposit,
  onProfit,
  onMenu
}) => {
  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Record<BottomNavKey, HTMLButtonElement | null>>({
    board: null,
    members: null,
    deposit: null,
    profit: null,
    menu: null
  });

  const [isHidden, setIsHidden] = useState(false);
  const [svgMetrics, setSvgMetrics] = useState<{ viewBox: string; d: string }>({
    viewBox: '0 0 400 105',
    d: 'M 0 0 L 400 0 L 400 105 L 0 105 Z'
  });

  const updateCurve = useCallback(() => {
    const nav = navRef.current;
    const activeEl = itemRefs.current[activeKey];
    if (!nav || !activeEl) return;

    const width = nav.clientWidth;
    const height = nav.clientHeight;
    if (width <= 0 || height <= 0) return;

    const center = activeEl.offsetLeft + activeEl.offsetWidth / 2;
    const curveWidth = Math.min(115, width * 0.22);
    const depth = Math.min(55, height * 0.55);

    const x1 = center - curveWidth;
    const x2 = center + curveWidth;

    const d = `
      M 0 0
      L ${x1} 0
      C ${center - curveWidth * 0.55} 0,
        ${center - curveWidth * 0.55} ${depth},
        ${center} ${depth}
      C ${center + curveWidth * 0.55} ${depth},
        ${center + curveWidth * 0.55} 0,
        ${x2} 0
      L ${width} 0
      L ${width} ${height}
      L 0 ${height}
      Z
    `;

    setSvgMetrics({
      viewBox: `0 0 ${width} ${height}`,
      d
    });
  }, [activeKey]);

  useEffect(() => {
    const rafId = requestAnimationFrame(updateCurve);

    const handleResize = () => updateCurve();
    window.addEventListener('resize', handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && navRef.current) {
      observer = new ResizeObserver(() => updateCurve());
      observer.observe(navRef.current);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      if (observer) observer.disconnect();
    };
  }, [updateCurve]);

  useEffect(() => {
    let lastScroll = window.scrollY;
    let scrollTimer: ReturnType<typeof setTimeout> | undefined;

    const handleScroll = () => {
      const currentScroll = window.scrollY;
      if (currentScroll > lastScroll && currentScroll > 100) {
        setIsHidden(true);
      } else {
        setIsHidden(false);
      }
      lastScroll = currentScroll;

      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        setIsHidden(false);
      }, 900);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimer) clearTimeout(scrollTimer);
    };
  }, []);

  return (
    <nav
      ref={navRef}
      id="bottomNav"
      className={`bottom-nav md:hidden no-print ${isHidden ? 'hide' : ''}`}
      onTouchStart={() => setIsHidden(false)}
      aria-label="প্রধান মোবাইল নেভিগেশন"
    >
      {/* CURVE BACKGROUND */}
      <svg
        className="nav-shape"
        id="navShape"
        xmlns="http://www.w3.org/2000/svg"
        viewBox={svgMetrics.viewBox}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path id="navPath" d={svgMetrics.d} />
      </svg>

      {/* 1. BOARD */}
      <button
        type="button"
        ref={(el) => {
          itemRefs.current.board = el;
        }}
        onClick={onBoard}
        className={`nav-item ${activeKey === 'board' ? 'active' : ''}`}
        aria-label="বোর্ড"
      >
        <svg viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
        <span>বোর্ড</span>
      </button>

      {/* 2. MEMBERS */}
      <button
        type="button"
        ref={(el) => {
          itemRefs.current.members = el;
        }}
        onClick={onMembers}
        className={`nav-item ${activeKey === 'members' ? 'active' : ''}`}
        aria-label="সদস্য"
      >
        <svg viewBox="0 0 24 24">
          <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
          <circle cx="9.5" cy="7" r="4" />
          <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
        <span>সদস্য</span>
      </button>

      {/* 3. DEPOSIT */}
      <button
        type="button"
        ref={(el) => {
          itemRefs.current.deposit = el;
        }}
        onClick={onDeposit}
        className={`nav-item ${activeKey === 'deposit' ? 'active' : ''}`}
        aria-label="জমা"
      >
        <svg
          className="money-icon"
          viewBox="0 0 512 512"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g className="money-lines">
            {/* MONEY BAG TOP */}
            <path d="M270 16 H400 L365 72 H304 Z" />
            {/* LEFT SIDE OF BAG */}
            <path d="M304 72 L241 151 C214 185 204 220 204 251 C204 273 209 292 220 307" />
            {/* RIGHT SIDE OF BAG */}
            <path d="M365 72 L425 148 C451 181 465 215 463 251 C462 286 445 311 418 328 L335 355" />
            {/* HAND */}
            <path d="M87 338 L160 302 C184 291 204 295 228 310 L310 336 C329 342 340 359 335 378 C330 397 312 409 292 404 L209 383" />
            {/* HAND SUPPORT */}
            <path d="M335 359 L432 324 C457 315 480 319 493 335 C507 353 493 377 475 390 L323 449 C298 460 274 463 249 455 L190 437 C171 431 157 435 139 444" />
            {/* SLEEVE */}
            <path d="M22 337 C17 327 22 317 33 313 L59 303 C70 299 81 305 86 317 L140 441 C145 452 140 464 129 469 L102 480 C91 485 80 479 75 468 Z" />
          </g>

          {/* TAKA SYMBOL */}
          <text
            className="taka-symbol"
            x="335"
            y="275"
            textAnchor="middle"
            fontSize="115"
            fontWeight="700"
            fontFamily="Hind Siliguri, sans-serif"
          >
            ৳
          </text>
        </svg>
        <span>জমা</span>
      </button>

      {/* 4. PROFIT */}
      <button
        type="button"
        ref={(el) => {
          itemRefs.current.profit = el;
        }}
        onClick={onProfit}
        className={`nav-item ${activeKey === 'profit' ? 'active' : ''}`}
        aria-label="লাভ"
      >
        <svg viewBox="0 0 24 24">
          <path d="M3 17l6-6 4 3 8-9" />
          <path d="M14 5h7v7" />
        </svg>
        <span>লাভ</span>
      </button>

      {/* 5. MENU */}
      <button
        type="button"
        ref={(el) => {
          itemRefs.current.menu = el;
        }}
        onClick={onMenu}
        className={`nav-item ${activeKey === 'menu' ? 'active' : ''}`}
        aria-label="মেনু"
      >
        <svg viewBox="0 0 24 24">
          <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 20l-2-6.8L4 11l6-2.2L12 3z" />
          <path d="M19 2v4" />
          <path d="M17 4h4" />
          <path d="M5 18v3" />
          <path d="M3.5 19.5h3" />
        </svg>
        <span>মেনু</span>
      </button>
    </nav>
  );
};
