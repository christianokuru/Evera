"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type ConfirmOptions = { title: string; body?: string; confirmLabel?: string; destructive?: boolean };
const Ctx = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

/** Styled confirm dialog (never window.confirm). Usage: `if (await confirm({...}))`. */
export function useConfirm() {
  return useContext(Ctx);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const resolver = useRef<(v: boolean) => void>(null);
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);

  const confirm = useCallback((o: ConfirmOptions) => {
    setOpts(o);
    requestAnimationFrame(() => ref.current?.showModal());
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (v: boolean) => {
    ref.current?.close();
    resolver.current?.(v);
    resolver.current = null;
  };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <dialog
        ref={ref}
        onCancel={(e) => {
          e.preventDefault();
          close(false);
        }}
        className="m-auto w-[min(92vw,420px)] rounded-[28px] bg-cream p-0 text-espresso shadow-[var(--shadow-lift)]"
      >
        {opts ? (
          <div className="p-7">
            <h2 className="display-sm">{opts.title}</h2>
            {opts.body ? <p className="mt-3 text-[15px] text-taupe">{opts.body}</p> : null}
            <div className="mt-7 flex flex-wrap justify-end gap-3">
              <Button variant="ghost" onClick={() => close(false)}>
                Keep it
              </Button>
              <Button variant={opts.destructive ? "destructive" : "default"} onClick={() => close(true)} autoFocus>
                {opts.confirmLabel ?? "Confirm"}
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </Ctx.Provider>
  );
}
