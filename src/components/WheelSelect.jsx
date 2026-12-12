import { useEffect, useRef } from 'react';

/** Share the filter dialog's throttled wheel stepping between native selects and the set picker. */
export function useWheelStep(selectRef, onStep) {
  const changeRef = useRef(onStep);
  changeRef.current = onStep;
  const enabled = Boolean(onStep);
  useEffect(() => {
    if (!enabled) return;
    const select = selectRef.current;
    let lastChange = -Infinity;
    function changeWithWheel(event) {
      if (select.disabled || event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      if (event.timeStamp - lastChange < 160) return;
      if (changeRef.current(Math.sign(event.deltaY))) lastChange = event.timeStamp;
    }
    select.addEventListener('wheel', changeWithWheel, { passive: false });
    return () => select.removeEventListener('wheel', changeWithWheel);
  }, [enabled, selectRef]);
}

export default function WheelSelect({ onValueChange, children, ...props }) {
  const selectRef = useRef(null);
  useWheelStep(selectRef, step => {
    const select = selectRef.current;
    const options = Array.from(select.options).filter(option => !option.disabled);
    const next = options[options.findIndex(option => option.value === select.value) + step];
    if (next) onValueChange(next.value);
    return Boolean(next);
  });
  return <select {...props} ref={selectRef} onChange={event => onValueChange(event.target.value)}>{children}</select>;
}
