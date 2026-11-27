import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import DashboardView from '../views/DashboardView.vue'
import { useAuthStore } from '@/stores/auth'
import { siteConfig } from '@/stores/site'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  // scrollBehavior(to, from, savedPosition) {
  //   return { top: 0 }
  // },
  routes: [
    {
      path: '/',
      name: 'home',
      component: DashboardView
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('../views/RegisterView.vue')
    },
    {
      path: '/forgot',
      name: 'forgot',
      component: () => import('../views/ForgotView.vue')
    },
    {
      path: '/reset',
      name: 'reset',
      props: (route) => ({ email: route.query.email, token: route.query.token }),
      component: () => import('../views/ResetView.vue')
    },
    {
      path: '/about',
      name: 'about',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/AboutView.vue')
    },
    {
      // Public certificate check (link and QR code on the certificate)
      path: '/verify/:code',
      name: 'verify',
      meta: { requiresAuth: false },
      component: () => import('../views/VerifyView.vue')
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      meta: { requiresAuth: false },
      component: DashboardView
    },
    {
      path: '/spaces',
      name: 'spaces',
      meta: { requiresAuth: true },
      component: DashboardView
    },
    {
      path: '/agenda',
      name: 'agenda',
      meta: { requiresAuth: true },
      component: DashboardView
    },
    {
      path: '/space/:uid',
      name: 'space',
      meta: { requiresAuth: true },
      component: () => import('../views/SpaceView.vue')
    },
    {
      path: '/space/:uid/about',
      name: 'space-about',
      meta: { requiresAuth: false },
      component: () => import('../views/SpaceAboutView.vue')
    },
    {
      path: '/space/:uid/admin',
      name: 'space-admin',
      meta: { requiresAuth: true },
      component: () => import('../views/SpaceAdminView.vue')
    },
    {
      path: '/space/:uid/module/:moduleId',
      name: 'space-module',
      meta: { requiresAuth: true },
      component: () => import('../views/SpaceView.vue')
    },
    {
      path: '/space/:uid/module/:moduleId/unit/:unitId',
      name: 'spaces-module-unit',
      meta: { requiresAuth: true },
      component: () => import('../views/SpaceView.vue')
    },
    {
      path: '/space/:uid/module/:moduleId/unit/:unitId/lesson/:lessonId',
      name: 'spaces-module-unit-lesson',
      meta: { requiresAuth: true },
      component: () => import('../views/SpaceView.vue')
    },
    {
      path: '/enroll/:uid',
      name: 'enroll',
      meta: { requiresAuth: false },
      component: () => import('../views/SpaceView.vue')
    },
    {
      path: '/certificate-paid/:uid',
      name: 'certificate-paid',
      meta: { requiresAuth: false },
      component: () => import('../views/CertificatePaidView.vue')
    },
    {
      path: '/space/:uid/bookmarks',
      name: 'bookmarks',
      meta: { requiresAuth: true },
      component: () => import('../views/BookmarksView.vue')
    },
    {
      path: '/space/:uid/progress',
      name: 'progress',
      meta: { requiresAuth: true },
      component: () => import('../views/ProgressView.vue')
    },
    {
      path: '/space/:uid/certificate',
      name: 'certificate',
      meta: { requiresAuth: true },
      component: () => import('../views/CertificateView.vue')
    },
    {
      path: '/space/:uid/calendar',
      name: 'calendar',
      meta: { requiresAuth: true },
      component: () => import('../views/CalendarView.vue')
    },
    {
      path: '/space/:uid/forum',
      name: 'forum',
      meta: { requiresAuth: true },
      component: () => import('../views/ForumView.vue')
    },
    {
      path: '/space/:uid/forum/channel/:channelId',
      name: 'forum-channel',
      meta: { requiresAuth: true },
      component: () => import('../views/ForumView.vue')
    },
    {
      // A thread of a channel with a landing page (channel option landingPage)
      path: '/space/:uid/forum/channel/:channelId/thread/:threadId',
      name: 'forum-channel-thread',
      meta: { requiresAuth: true },
      component: () => import('../views/ForumView.vue')
    },
    {
      path: '/space/:uid/forum/user/:userId',
      name: 'forum-channel-user',
      meta: { requiresAuth: true },
      component: () => import('../views/ForumView.vue')
    },
    {
      path: '/account',
      name: 'account',
      meta: { requiresAuth: true },
      component: () => import('../views/AccountView.vue'),
      children: [
        {
          path: 'profile',
          name: 'account-profile',
          meta: { requiresAuth: true },
          children: [
            {
              name: 'account-profile',
              path: '',
              meta: { requiresAuth: true },
              component: () => import('../components/account/Profile.vue')
            },
            {
              name: 'account-password',
              path: 'password',
              meta: { requiresAuth: true },
              component: () => import('../components/account/ChangePassword.vue')
            }
          ]
        }
      ]
    }
  ]
})

router.beforeEach(async (to, from, next) => {
  const authStore = useAuthStore()
  if (to.meta.requiresAuth && !authStore.isAuthenticated()) return next({ name: 'login' })
  // Sites without a public catalogue (e.g. Balkar) start at the login page.
  if (
    !siteConfig.publicHome &&
    !authStore.isAuthenticated() &&
    (to.name === 'home' || to.name === 'dashboard')
  ) {
    return next({ name: 'login' })
  }

  // to.meta.transition = 'fade' 

  // Delay scroll to top to allow for fade transition to complete
  setTimeout(() => {
    scrollTo({ top: 0, behavior: 'smooth' })
  }, 500) // Increased delay to account for fade out (200ms) + fade in (300ms)

  next()
})

export default router
