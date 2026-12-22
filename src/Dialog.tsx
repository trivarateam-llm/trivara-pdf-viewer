import type { FormEvent, ReactNode } from 'react';
import { useBack } from './lib/back';

export function Dialog(props: {
  title: string;
  action: string;
  children: ReactNode;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  useBack(true, props.onCancel);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    props.onSubmit();
  };
  return (
    <div className="scrim" onClick={props.onCancel}>
      <form className="dialog" role="dialog" aria-label={props.title} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{props.title}</h2>
        {props.children}
        <div className="dialog-actions">
          <button type="button" className="text-button" onClick={props.onCancel}>Cancel</button>
          <button type="submit" className="solid-button">{props.action}</button>
        </div>
      </form>
    </div>
  );
}
