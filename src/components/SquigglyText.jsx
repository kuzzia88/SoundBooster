import { useId, useEffect, useRef } from "react";
import "./SquigglyText.css";

export default function SquigglyText({
  children,
  href,
  target,
  rel,
  steps = 5,
  stepDuration = 80,
  scale = [6, 8],
  baseFrequency = 0.02,
  numOctaves = 3,
  className = "",
  as: Tag = "span",
}) {
  const id = useId().replace(/:/g, "");
  const ref = useRef(null);

  useEffect(() => {
    let frame;
    let start;

    const animate = (time) => {
      if (!start) start = time;

      const step = Math.floor((time - start) / stepDuration) % steps;

      if (ref.current) {
        ref.current.style.filter = `url(#squiggly-${id}-${step})`;
      }

      frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [id, steps, stepDuration]);

  const Component = href ? "a" : Tag;

  return (
    <>
      <svg className="squiggly-defs">
        <defs>
          {Array.from({ length: steps }, (_, i) => (
            <filter key={i} id={`squiggly-${id}-${i}`}>
              <feTurbulence
                baseFrequency={baseFrequency}
                numOctaves={numOctaves}
                seed={i}
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale={Array.isArray(scale) ? scale[i % scale.length] : scale}
              />
            </filter>
          ))}
        </defs>
      </svg>

      <Component
        ref={ref}
        href={href}
        target={target}
        rel={target === "_blank" ? rel || "noopener noreferrer" : rel}
        className={`squiggly-text ${className}`}
      >
        {children}
      </Component>
    </>
  );
}