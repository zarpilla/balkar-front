/**
 * Course sections a manager can hide in Strapi (hideContent, hideProgress, hideBookmarks).
 * hideContent makes a community-only space: no Content, Progress, Bookmarks or Certificate.
 */

export const showContent = (space: any) => !space?.hideContent
export const showProgress = (space: any) => showContent(space) && !space?.hideProgress
export const showBookmarks = (space: any) => showContent(space) && !space?.hideBookmarks

/** Where "go to the course" leads: the content, or the community of a community-only space. */
export const spaceHome = (uid: string, space: any) => {
  if (showContent(space)) return `/space/${uid}`
  if (space?.forum && (space.enrolled || space.manager)) return `/space/${uid}/forum`
  return `/space/${uid}/about`
}
