import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { CLINICAL_DISCLAIMER_PATH, PRIVACY_POLICY_PATH, TERMS_AND_CONDITIONS_PATH } from '@/lib/medaskDoctorsLegal'

function doctorsRouteMeta(meta: Record<string, boolean>): Record<string, boolean> {
  return {
    ...meta,
  }
}

export function createDoctorsRoutes(): RouteRecordRaw[] {
  const childRoutes: RouteRecordRaw[] = [
    {
      path: '',
      redirect: 'login',
    },
    {
      path: 'login',
      name: 'doctors-sign-in',
      component: () => import('@/views/medask-doctors/DoctorLoginView.vue'),
      meta: doctorsRouteMeta({ unauthOnly: true }),
    },
    {
      path: 'register',
      name: 'doctors-register',
      component: () => import('@/views/medask-doctors/DoctorRegisterView.vue'),
      meta: doctorsRouteMeta({ unauthOnly: true }),
    },
    {
      path: 'forgot-password',
      name: 'doctors-forgot-password',
      component: () => import('@/views/medask-doctors/DoctorForgotPasswordView.vue'),
      meta: doctorsRouteMeta({ unauthOnly: true }),
    },
    {
      path: 'reset-password/:token',
      name: 'doctors-reset-password',
      component: () => import('@/views/medask-doctors/DoctorResetPasswordView.vue'),
      meta: doctorsRouteMeta({ unauthOnly: true }),
    },
    {
      // Public legal pages: no auth meta, so signed-in and signed-out users can both open them.
      path: TERMS_AND_CONDITIONS_PATH.slice(1),
      name: 'doctors-terms-and-conditions',
      component: () => import('@/views/medask-doctors/DoctorTermsView.vue'),
    },
    {
      path: PRIVACY_POLICY_PATH.slice(1),
      name: 'doctors-privacy-policy',
      component: () => import('@/views/medask-doctors/DoctorPrivacyView.vue'),
    },
    {
      path: CLINICAL_DISCLAIMER_PATH.slice(1),
      name: 'doctors-clinical-disclaimer',
      component: () => import('@/views/medask-doctors/DoctorDisclaimerView.vue'),
    },
    {
      path: 'profile',
      name: 'doctors-profile',
      component: () => import('@/views/medask-doctors/DoctorProfileView.vue'),
      meta: doctorsRouteMeta({ requiresDoctorSession: true }),
    },
    {
      path: 'coupon',
      name: 'doctors-coupon',
      component: () => import('@/views/medask-doctors/DoctorCouponView.vue'),
      meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true }),
    },
    {
      path: 'welcome',
      name: 'doctors-welcome',
      component: () => import('@/views/medask-doctors/DoctorWelcomeView.vue'),
      meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true, requiresAccessGrant: true }),
    },
    {
      path: 'chat',
      name: 'doctors-chat-empty',
      component: () => import('@/views/medask-doctors/DoctorChatEmptyView.vue'),
      meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true, requiresAccessGrant: true }),
    },
    {
      path: 'chat/:conversation_id',
      name: 'doctors-chat-active',
      component: () => import('@/views/medask-doctors/DoctorChatActiveView.vue'),
      props: true,
      meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true, requiresAccessGrant: true }),
    },
  ]

  if (MEDASK_DOCTORS_FLAGS.directSubscription) {
    childRoutes.push(
      {
        path: 'plan',
        name: 'doctors-plan',
        component: () => import('@/views/medask-doctors/DoctorPlanView.vue'),
        meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true }),
      },
      {
        path: 'payment',
        name: 'doctors-payment',
        component: () => import('@/views/medask-doctors/DoctorPaymentView.vue'),
        meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true }),
      },
    )
  }

  if (MEDASK_DOCTORS_FLAGS.patientManagement) {
    childRoutes.push(
      {
        path: 'patients',
        name: 'doctors-patients',
        component: () => import('@/views/medask-doctors/DoctorsPatientsView.vue'),
        meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true, requiresAccessGrant: true }),
      },
      {
        path: 'patients/new',
        name: 'doctors-patient-new',
        component: () => import('@/views/medask-doctors/DoctorPatientNewView.vue'),
        meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true, requiresAccessGrant: true }),
      },
      {
        path: 'patients/:patient_id',
        name: 'doctors-patient-detail',
        component: () => import('@/views/medask-doctors/DoctorPatientDetailView.vue'),
        props: true,
        meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true, requiresAccessGrant: true }),
      },
      {
        path: 'patients/:patient_id/chat/:conversation_id',
        name: 'doctors-patient-chat',
        component: () => import('@/views/medask-doctors/DoctorPatientChatView.vue'),
        props: true,
        meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true, requiresAccessGrant: true }),
      },
    )
  }

  if (MEDASK_DOCTORS_FLAGS.settings) {
    childRoutes.push({
      path: 'settings',
      name: 'doctors-settings',
      component: () => import('@/views/medask-doctors/DoctorSettingsView.vue'),
      meta: doctorsRouteMeta({ requiresDoctorSession: true, requiresCompletedProfile: true, requiresAccessGrant: true }),
    })
  }

  // An address that matches nothing shows the "page does not exist" message.
  childRoutes.push({
    path: ':catchAll(.*)*',
    name: 'doctors-not-found',
    component: () => import('@/views/medask-doctors/DoctorNotFoundView.vue'),
  })

  return [
    {
      path: '/',
      component: () => import('@/components/medask-doctors/layout/DoctorsRouteGate.vue'),
      children: childRoutes,
    },
  ]
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: createDoctorsRoutes(),
})

/**
 * Each screen's code is fetched the first time it is opened. Once the first
 * screen is up and the browser is idle, fetch the signed-in screens ahead of
 * time, so the first click on each one does not wait on the network.
 */
function warmSignedInScreens(): void {
  const screens: (() => Promise<unknown>)[] = [
    () => import('@/views/medask-doctors/DoctorChatEmptyView.vue'),
    () => import('@/views/medask-doctors/DoctorChatActiveView.vue'),
    () => import('@/views/medask-doctors/DoctorSettingsView.vue'),
    ...(MEDASK_DOCTORS_FLAGS.patientManagement
      ? [
          () => import('@/views/medask-doctors/DoctorsPatientsView.vue'),
          () => import('@/views/medask-doctors/DoctorPatientNewView.vue'),
          () => import('@/views/medask-doctors/DoctorPatientDetailView.vue'),
          () => import('@/views/medask-doctors/DoctorPatientChatView.vue'),
        ]
      : []),
  ]
  const run = (): void => {
    screens.forEach((load: () => Promise<unknown>): void => {
      void load().catch((): void => undefined)
    })
  }
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 4000 })
  } else {
    window.setTimeout(run, 1500)
  }
}

if (typeof window !== 'undefined') {
  void router.isReady().then((): void => {
    if (router.currentRoute.value.meta.requiresAccessGrant) warmSignedInScreens()
    else {
      // Signed out: wait until the doctor is inside the app.
      const stop = router.afterEach((to): void => {
        if (to.meta.requiresAccessGrant) {
          stop()
          warmSignedInScreens()
        }
      })
    }
  })
}

export default router
