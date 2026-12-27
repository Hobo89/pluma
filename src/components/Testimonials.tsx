import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  testimonials,
  type TestimonialRecord,
} from "../content/testimonials";
import { bindTestimonialWallScroll } from "../lib/testimonialWallScroll";
import { TestimonialCard } from "./TestimonialCard";

const COLUMN_DURATIONS = [42, 56, 48] as const;
const MOBILE_DURATION = 110;

function columnCountFromViewport() {
  if (typeof window === "undefined") return 3;
  if (window.innerWidth <= 767) return 1;
  if (window.innerWidth <= 1099) return 2;
  return 3;
}

function useColumnCount() {
  const [count, setCount] = useState(columnCountFromViewport);

  useEffect(() => {
    const update = () => setCount(columnCountFromViewport());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return count;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reduced;
}

function splitColumns(
  items: readonly TestimonialRecord[],
  count: number,
): TestimonialRecord[][] {
  const columns: TestimonialRecord[][] = Array.from(
    { length: count },
    () => [],
  );

  items.forEach((item, index) => {
    columns[index % count].push(item);
  });

  return columns;
}

export function Testimonials() {
  const { t } = useLanguage();
  const columnCount = useColumnCount();
  const reducedMotion = usePrefersReducedMotion();
  const columns = useMemo(
    () => splitColumns(testimonials, columnCount),
    [columnCount],
  );
  const viewportRef = useRef<HTMLDivElement>(null);
  const horizontal = columnCount === 1 && !reducedMotion;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || reducedMotion) return;
    return bindTestimonialWallScroll(viewport);
  }, [reducedMotion, columnCount]);

  return (
    <section
      id="reviews"
      aria-labelledby="testimonials-heading"
      className="psl-testimonial-wall"
    >
      <h2 id="testimonials-heading" className="psl-title psl-testimonial-wall__title">
        {t("testimonials.title")}
      </h2>

      <div
        ref={viewportRef}
        className={[
          "psl-testimonial-wall__viewport",
          reducedMotion ? "psl-testimonial-wall__viewport--static" : "",
          horizontal ? "psl-testimonial-wall__viewport--horizontal" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {columns.map((column, columnIndex) => {
          const loop = reducedMotion ? column : [...column, ...column];
          const reverse = !reducedMotion && columnIndex === 1;

          return (
            <div
              key={`column-${columnCount}-${columnIndex}`}
              className="psl-testimonial-wall__column"
            >
              <div
                className={[
                  "psl-testimonial-wall__track",
                  reverse ? "psl-testimonial-wall__track--reverse" : "",
                  horizontal ? "psl-testimonial-wall__track--horizontal" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{
                  animationDuration: `${
                    columnCount === 1
                      ? MOBILE_DURATION
                      : (COLUMN_DURATIONS[columnIndex] ?? 50)
                  }s`,
                }}
              >
                {loop.map((item, index) => (
                  <TestimonialCard
                    key={`${item.id}-${columnIndex}-${index}`}
                    {...item}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** One horizontal row, the same treatment as the mobile client wall. */
export function TestimonialStrip({
  items,
  labelledBy,
}: {
  items: readonly TestimonialRecord[];
  labelledBy?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const loop = reducedMotion ? items : [...items, ...items];

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || reducedMotion) return;
    return bindTestimonialWallScroll(viewport);
  }, [reducedMotion, items]);

  return (
    <div
      className="psl-testimonial-wall psl-events__strip"
      aria-labelledby={labelledBy}
    >
      <div
        ref={viewportRef}
        className={[
          "psl-testimonial-wall__viewport",
          "psl-testimonial-wall__viewport--horizontal",
          reducedMotion ? "psl-testimonial-wall__viewport--static" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="psl-testimonial-wall__column">
          <div
            className="psl-testimonial-wall__track psl-testimonial-wall__track--horizontal"
            style={{ animationDuration: `${MOBILE_DURATION}s` }}
          >
            {loop.map((item, index) => (
              <TestimonialCard key={`${item.id}-${index}`} {...item} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
