import service from '@/service/index'

const resource: string = 'events'
export const events = {
  // Events of a course's Calendar tab (enrolled people and managers)
  space: (uid: string, locale: string) =>
    service({ requiresAuth: true }).get(`${resource}/space/${uid}?locale=${locale}`)
}
