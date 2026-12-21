'use server';

import { setPartnerProgramStatusAdmin } from '@/lib/partner/program';
import type { PartnerProgramStatus } from '@/lib/partner/program-shared';

export async function actionSetPartnerProgramStatus(status: PartnerProgramStatus) {
  return setPartnerProgramStatusAdmin(status);
}
