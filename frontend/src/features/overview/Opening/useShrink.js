import { useLayoutEffect, useRef } from "react";

// How much larger the text is at the top of the page, if there is room.
const LARGEST = 1.8;
// The text follows the scroll with a short glide of about this long. Without
// it the size jumps with every click of a mouse wheel where the system's
// animations are off, because the browser then scrolls in steps.
const GLIDE_MS = 90;

// Scales the text of Opening from large (top of the page) to its normal size
// (the space above it is scrolled away). It is a transform, so nothing is laid
// out again while scrolling. `content` is measured again when it changes.
export function useShrink(content) {
  const box = useRef(null);
  const row = useRef(null);
  const text = useRef(null);
  const buttons = useRef(null);

  useLayoutEffect(() => {
    const els = {
      box: box.current,
      row: row.current,
      text: text.current,
      buttons: buttons.current,
    };
    let distance = 1; // scrolled pixels from large to normal
    let grow = 0; // what the large text adds to its scale
    let now = 0; // 0 is large, 1 is normal
    let frame = 0;
    let last = 0;

    const target = () => Math.min(1, Math.max(0, window.scrollY / distance));
    function draw() {
      els.text.style.transform =
        now < 1 ? `scale(${1 + (1 - now) * grow})` : "";
    }
    function step(time) {
      const goal = target();
      const passed = Math.min(50, time - last);
      last = time;
      now += (goal - now) * (1 - Math.exp(-passed / GLIDE_MS));
      if (Math.abs(goal - now) < 0.001) now = goal;
      draw();
      frame = now === goal ? 0 : requestAnimationFrame(step);
    }
    function follow() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
    // offsetWidth and offsetHeight are the sizes without the transform.
    function measure() {
      const below = els.text.offsetTop + els.text.offsetHeight;
      const beside = els.buttons.offsetTop < below;
      const room =
        els.row.offsetWidth - (beside ? els.buttons.offsetWidth + 32 : 0);
      grow = Math.max(0, Math.min(LARGEST, room / els.text.offsetWidth) - 1);
      distance = Math.max(1, parseFloat(getComputedStyle(els.box).paddingTop));
      now = target();
      draw();
    }

    measure();
    // The box changes with the window, the text when the fonts arrive.
    const resized = new ResizeObserver(measure);
    resized.observe(els.box);
    resized.observe(els.text);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", follow, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", follow);
    };
  }, [content]);

  return { box, row, text, buttons };
}
