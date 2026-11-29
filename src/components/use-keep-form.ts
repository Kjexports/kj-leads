"use client";

import { useTransition, type FormEvent } from "react";

/**
 * Submits a form to a useActionState action without React's automatic
 * form reset, so typed values stay put when the server returns an error.
 */
export function useKeepForm(dispatch: (fd: FormData) => void) {
  const [pending, startTransition] = useTransition();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  }
  return { onSubmit, pending };
}
