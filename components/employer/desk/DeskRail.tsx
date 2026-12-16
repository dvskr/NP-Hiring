/**
 * The page-level tab rail (desk.css .dk-rail): the kit's real tab list (role tablist, aria-selected, the arrow keys,
 * Home and End) drawn as a white pill track on the band's lower edge, the chosen tab filled with the band's deep
 * teal, a count in a chip. The band that carries it says so (DeskBand rail), so it leaves the rail its room. With more
 * tabs than a phone's width the track scrolls inside itself and keeps the chosen tab in view; it never wraps.
 *
 * The dashboard's Posts and Saved candidates, and Settings' five sections, are this one rail.
 */
import { EmpTabs, type EmpTabsProps } from '@/components/employer/ui';

export function DeskRail({ className, ...props }: EmpTabsProps) {
    return <EmpTabs {...props} className={className ? `dk-rail ${className}` : 'dk-rail'} />;
}
