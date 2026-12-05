/**
 * The project's own coordinates, in one place.
 *
 * The GitHub owner is a property of the project, not of the signed-in user -
 * nothing else in the app should spell it out.
 */
export const PROJECT = {
  owner: "5tratz",
  repo: "Seikai",
  get repositoryUrl(): string {
    return `https://github.com/${this.owner}/${this.repo}`;
  },
  get issuesUrl(): string {
    return `${this.repositoryUrl}/issues/new`;
  },
  get releasesUrl(): string {
    return `${this.repositoryUrl}/releases`;
  },
} as const;
