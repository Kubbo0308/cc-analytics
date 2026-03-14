export function isRecoverableFsError(err: unknown): boolean {
  if (!(err instanceof Error) || !("code" in err)) return false;
  const code = (err as NodeJS.ErrnoException).code;
  return ["ENOENT", "EACCES", "EISDIR", "EPERM"].includes(code ?? "");
}
