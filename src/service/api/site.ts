import service from '@/service/index'

export const site = {
  // Home page content chosen in Administration → Home lesson (public)
  home: (locale: string) => service({ requiresAuth: false }).get(`site-home?locale=${locale}`)
}
