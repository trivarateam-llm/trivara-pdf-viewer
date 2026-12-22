import { useEffect, useRef } from 'react';

// Android's back button closes whatever opened last: menu, search, panel, then the document.
const stack: { current: () => void }[] = [];

export function useBack(active: boolean, handler: () => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    stack.push(ref);
    return () => void stack.splice(stack.indexOf(ref), 1);
  }, [active]);
}

export function goBack(): boolean {
  const top = stack.at(-1);
  top?.current();
  return !!top;
}
