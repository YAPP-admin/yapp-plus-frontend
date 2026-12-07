/** Figma 원본 SVG 레이어를 조합하며 오류 화면의 장식 모션 수명만 소유한다. */
import { useLayoutEffect, useState } from 'react';
import { useScreenActiveContext } from '../lib/screen-activity';
import { body, frame, head, zzzLarge, zzzMedium, zzzSmall } from './error-illustration.css';

/** 2초 모션을 두 번 재생한다. 숨김 화면의 재생 시간을 제외하며 완료 후에는 재시작하지 않는다. */
export function ErrorIllustration() {
  const active = useScreenActiveContext();
  const [elapsed, setElapsed] = useState(0);
  useLayoutEffect(() => {
    const startedAt = performance.now();
    return () => {
      if (active) {
        const visibleDuration = performance.now() - startedAt;
        setElapsed((value) => Math.min(4000, value + visibleDuration));
      }
    };
  }, [active]);
  const motionStyle = { animationDelay: `${-elapsed}ms` };

  return (
    // SEED의 display:none은 CSS 모션을 취소하므로, 복귀 시 누적 시간에서 새 타임라인을 시작한다.
    <svg
      key={String(active)}
      className={frame}
      data-active={active}
      width={350}
      height={170}
      viewBox="0 0 350 170"
      aria-hidden="true"
      focusable="false"
    >
      <svg x={-85.2355} y={22} width={519.231} height={126} viewBox="0 0 519.231 126">
        <g transform="translate(519.231 0) scale(-1 1)">
          <g transform="translate(276.2155 110.61)">
            <g className={body} style={motionStyle}>
              <g transform="matrix(0.9967944 0.0800056 -0.0800056 0.9967944 0 0)">
                <image
                  href="/images/error/body.svg"
                  x={-29.21405}
                  y={-20.111}
                  width={58.4281}
                  height={40.222}
                />
              </g>
            </g>
          </g>
          <g transform="translate(311.3055 56.96)">
            <g className={zzzSmall} style={motionStyle}>
              <image
                href="/images/error/zzz-small.svg"
                transform="scale(-1 1)"
                x={-5.10025}
                y={-5.1}
                width={10.2005}
                height={10.2}
              />
            </g>
          </g>
          <g transform="translate(328.5955 53.06)">
            <g className={zzzMedium} style={motionStyle}>
              <image
                href="/images/error/zzz-medium.svg"
                transform="matrix(-0.9707263 0.2401885 0.2401901 0.9707259 0 0)"
                x={-5.84425}
                y={-5.844}
                width={11.6885}
                height={11.688}
              />
            </g>
          </g>
          <g transform="translate(346.9955 39.31)">
            <g className={zzzLarge} style={motionStyle}>
              <image
                href="/images/error/zzz-large.svg"
                transform="matrix(-0.9743732 0.224938 0.2249376 0.9743732 0 0)"
                x={-7.3999}
                y={-7.3997}
                width={14.7998}
                height={14.7994}
              />
            </g>
          </g>
          <image
            href="/images/error/desk.svg"
            x={128.7715}
            y={48.337}
            width={254.608}
            height={132.046}
          />
          <g transform="translate(257.3155 80.41)">
            <g className={head} style={motionStyle}>
              <g transform="translate(14.4 -34.17) rotate(-3.78) skewX(6.57)">
                <image
                  href="/images/error/ear-left.svg"
                  x={-6.56}
                  y={-10.80355}
                  width={13.12}
                  height={21.6071}
                />
              </g>
              <g transform="translate(-30.17 -29.27) rotate(-3.78) skewX(6.57)">
                <image
                  href="/images/error/ear-right.svg"
                  x={-6.56}
                  y={-10.80355}
                  width={13.12}
                  height={21.6071}
                />
              </g>
              <g transform="translate(0.38 0.55) rotate(0.26)">
                <image
                  href="/images/error/face.svg"
                  x={-45.38285}
                  y={-31.24115}
                  width={90.7657}
                  height={62.4823}
                />
              </g>
              <g transform="translate(-14.84 8.43) rotate(47.42) skewX(0.06)">
                <image
                  href="/images/error/nose.svg"
                  x={-5.8334}
                  y={-5.8334}
                  width={11.946}
                  height={11.946}
                />
              </g>
              <g transform="translate(-33.44 22.88) rotate(4.59)">
                <image
                  href="/images/error/hand.svg"
                  x={-11.76925}
                  y={-9.15385}
                  width={23.5385}
                  height={18.3077}
                />
              </g>
              <g transform="translate(-28.89 19.31) rotate(4.59)">
                <image
                  href="/images/error/hand-line.svg"
                  x={-8.6963}
                  y={-6.4077}
                  width={17.3926}
                  height={12.8154}
                />
              </g>
              <g transform="translate(-30.24 6.89) rotate(-7.18)">
                <image
                  href="/images/error/eye-left.svg"
                  x={-3.138465}
                  y={-1.176925}
                  width={6.27693}
                  height={2.35385}
                />
              </g>
              <g transform="translate(1.37 6.06) rotate(-177.32) scale(1 -1)">
                <image
                  href="/images/error/eye-right.svg"
                  x={-3.13845}
                  y={-1.176925}
                  width={6.2769}
                  height={2.35385}
                />
              </g>
              <g transform="translate(-4.9 21.35) rotate(149.35) scale(1 -1) skewX(-0.06)">
                <image
                  href="/images/error/arm.svg"
                  x={-19.2348}
                  y={-16.6858}
                  width={38.4696}
                  height={33.3716}
                />
              </g>
              <g transform="translate(-9.78 16.64) rotate(149.35) scale(1 -1) skewX(-0.06)">
                <image
                  href="/images/error/arm-line.svg"
                  x={-18.99095}
                  y={-11.3268}
                  width={37.9819}
                  height={22.6536}
                />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </svg>
  );
}
