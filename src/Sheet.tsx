import { createContext, useContext, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { useBack } from './lib/back';

const Close = createContext(() => {});

/** A menu that rises from the bottom edge, within reach of the thumb. */
export function Sheet(props: { title: string; children: ReactNode; onClose: () => void }) {
  useBack(true, props.onClose);
  return (
    <div className="scrim sheet-scrim" onClick={props.onClose}>
      <div className="sheet" role="menu" aria-label={props.title} onClick={(e) => e.stopPropagation()}>
        <h2>{props.title}</h2>
        <Close.Provider value={props.onClose}>{props.children}</Close.Provider>
      </div>
    </div>
  );
}

export function SheetItem(props: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  /** Shows a switch when set. */
  on?: boolean;
  onPick: () => void;
}) {
  const close = useContext(Close);
  const toggle = props.on !== undefined;
  return (
    <button
      role={toggle ? 'menuitemcheckbox' : 'menuitem'}
      aria-checked={props.on}
      onClick={() => {
        close();
        props.onPick();
      }}
    >
      <props.icon />
      <span>{props.label}</span>
      {toggle && <i className="switch" />}
    </button>
  );
}
