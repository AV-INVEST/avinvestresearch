'use server';

import { setPartnerProgramStatusAdmin, setPartnerSignupReleaseAdmin } from '@/lib/partner/program';
import type { PartnerProgramStatus } from '@/lib/partner/program-shared';

export async function actionSetPartnerProgramStatus(status: PartnerProgramStatus) {
  return setPartnerProgramStatusAdmin(status);
}

export async function actionSetPartnerSignupRelease(enable: boolean) {
  return setPartnerSignupReleaseAdmin(enable);
}
