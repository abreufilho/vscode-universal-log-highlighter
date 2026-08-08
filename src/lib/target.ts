export interface UriLike {
  path: string;
}

/** Keeps command routing deterministic for Explorer, text editors and custom tabs. */
export function selectTargetUri<T extends UriLike>(
  explicit: T | undefined,
  activeText: T | undefined,
  activeTab: { uri?: T } | undefined
): T | undefined {
  return explicit ?? activeText ?? activeTab?.uri;
}
