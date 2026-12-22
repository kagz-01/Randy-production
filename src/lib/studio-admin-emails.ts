export function parseStudioAdminEmails(
  configuredValues: readonly (string | undefined)[],
): ReadonlySet<string> {
  return new Set(
    configuredValues
      .flatMap((value) => value?.split(",") ?? [])
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}
