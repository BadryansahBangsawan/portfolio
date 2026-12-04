"use client";

import { useEffect, useRef, useState } from "react";

import { AdminButton } from "./ui";

type Request = { title: string; body?: string; confirm?: string; resolve: (ok: boolean) => void };
const EVENT = "admin:confirm";

/** Promise-based confirmation dialog: `if (await confirmDialog({...}))`. */
export const confirmDialog = (options: Omit<Request, "resolve">) =>
  new Promise<boolean>((resolve) =>
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { ...options, resolve } })),
  );

export const ConfirmHost = () => {
  const [request, setRequest] = useState<Request | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onRequest = (e: Event) => setRequest((e as CustomEvent<Request>).detail);
    window.addEventListener(EVENT, onRequest);
    return () => window.removeEventListener(EVENT, onRequest);
  }, []);

  useEffect(() => {
    if (request) dialog.current?.showModal();
  }, [request]);

  const close = (ok: boolean) => {
    request?.resolve(ok);
    dialog.current?.close();
    setRequest(null);
  };

  return (
    <dialog
      ref={dialog}
      onCancel={() => close(false)}
      className="m-auto w-[min(420px,calc(100vw-32px))] rounded-[16px] border border-border bg-surface p-5 text-text shadow-[0_24px_64px_#00000080] backdrop:bg-black/60 backdrop:backdrop-blur-[4px]"
    >
      {request && (
        <div className="flex flex-col gap-4">
          <h2 className="text-[16px] font-semibold">{request.title}</h2>
          {request.body && <p className="text-[13px] leading-[1.5] text-text-2">{request.body}</p>}
          <div className="flex justify-end gap-2">
            <AdminButton onClick={() => close(false)}>Cancel</AdminButton>
            <AdminButton variant="primary" className="bg-[#EF4444] text-white" onClick={() => close(true)} autoFocus>
              {request.confirm ?? "Delete"}
            </AdminButton>
          </div>
        </div>
      )}
    </dialog>
  );
};
