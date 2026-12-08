/**
 * The drawing that stands for each template category on the employer
 * resources pages: the hub's library index, the template library's shelves
 * and each template page's hero. One map, so a category reads the same on
 * all three. Not a route file.
 */
import type { BerryIconName } from '@/components/berry/BerryIcon';
import type { JdTemplateCategory } from '@/lib/jd-templates';

export const CATEGORY_ICONS: Readonly<Record<JdTemplateCategory, BerryIconName>> = {
  outpatient: 'clinic',
  inpatient: 'hospital',
  telehealth: 'telehealth',
  specialty: 'stethoscope',
};
