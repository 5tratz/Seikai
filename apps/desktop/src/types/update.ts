/** Result of the startup update check. */

export interface UpdateCheck {
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string | null;
  releaseName: string | null;
  publishedAt: string | null;
  notes: string | null;
  updateAvailable: boolean;
  /** The user already dismissed this exact version. */
  dismissed: boolean;
  status: "ok" | "no_release" | "unreachable";
  message: string;
}
