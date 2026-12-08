import type { ReactNode } from 'react';
import BerryIconSvg from './BerryIconSvg';
import * as core from './icons/core';
import * as tools from './icons/tools';
import * as general from './icons/general';

/* Every drawing of the "ink and wash" family by name. */
const DRAWINGS = {
    calculator: core.calculator,
    license: core.license,
    scale: core.scale,
    certificate: core.certificate,
    clinic: core.clinic,
    bell: core.bell,
    search: core.search,
    building: core.building,
    stethoscope: core.stethoscope,
    pin: core.pin,
    'clinic-profit': tools.clinicProfit,
    'clinical-hours': tools.clinicalHours,
    'cost-of-living': tools.costOfLiving,
    'vacancy-cost': tools.vacancyCost,
    'cost-per-hire': tools.costPerHire,
    'credentialing-timeline': tools.credentialingTimeline,
    'em-coding': tools.emCoding,
    'incident-to': tools.incidentTo,
    'interview-scorecard': tools.interviewScorecard,
    'job-description': tools.jobDescription,
    'loan-repayment': tools.loanRepayment,
    'offer-analyzer': tools.offerAnalyzer,
    'pay-transparency': tools.payTransparency,
    'prescriptive-authority': tools.prescriptiveAuthority,
    'practice-revenue': tools.practiceRevenue,
    'salary-benchmark': tools.salaryBenchmark,
    'salary-converter': tools.salaryConverter,
    'specialty-finder': tools.specialtyFinder,
    'tail-coverage': tools.tailCoverage,
    'total-comp': tools.totalComp,
    'travel-stipend': tools.travelStipend,
    wrvu: tools.wrvu,
    'dnp-vs-np': tools.dnpVsNp,
    'cert-renewal': tools.certRenewal,
    'license-by-state': tools.licenseByState,
    'np-vs-doctor': tools.npVsDoctor,
    'np-vs-pa': tools.npVsPa,
    'np-vs-rn': tools.npVsRn,
    practitioner: tools.practitioner,
    'practice-authority': tools.practiceAuthority,
    'tax-forms': tools.taxForms,
    'startup-checklist': tools.startupChecklist,
    briefcase: general.briefcase,
    people: general.people,
    resume: general.resume,
    bookmark: general.bookmark,
    handshake: general.handshake,
    target: general.target,
    megaphone: general.megaphone,
    inbox: general.inbox,
    money: general.money,
    wallet: general.wallet,
    percent: general.percent,
    chart: general.chart,
    'trend-up': general.trendUp,
    document: general.documentIcon,
    book: general.book,
    checklist: general.checklist,
    graduation: general.graduation,
    award: general.award,
    newspaper: general.newspaper,
    school: general.school,
    question: general.question,
    lightbulb: general.lightbulb,
    mail: general.mail,
    message: general.message,
    send: general.send,
    calendar: general.calendar,
    clock: general.clock,
    'clock-half': general.clockHalf,
    timer: general.timer,
    map: general.map,
    globe: general.globe,
    home: general.home,
    telehealth: general.telehealth,
    hospital: general.hospital,
    shield: general.shield,
    lock: general.lock,
    key: general.key,
    star: general.star,
    sparkle: general.sparkle,
    rocket: general.rocket,
    gift: general.gift,
    lightning: general.lightning,
    trophy: general.trophy,
    'heart-pulse': general.heartPulse,
    eye: general.eye,
    cursor: general.cursor,
    embed: general.embed,
    bug: general.bug,
    consent: general.consent,
} as const satisfies Record<string, ReactNode>;

export type BerryIconName = keyof typeof DRAWINGS;

export const BERRY_ICON_NAMES = Object.keys(DRAWINGS) as BerryIconName[];

interface BerryIconProps {
    name: BerryIconName;
    /** Width and height in CSS pixels. The drawings are made for 40 to 120. */
    size?: number;
    className?: string;
    /** Give a title only when the icon stands alone, with no words beside it. */
    title?: string;
}

/**
 * One icon of the site's own family by name, for feature-size spots on Berry
 * surfaces: tool cards, bento tiles, hub cards, stat cards. Small interface
 * marks (arrows, checks, chevrons) stay lucide, and clay surfaces keep their
 * clay icons.
 *
 * SERVER COMPONENTS ONLY: this file holds every drawing, so a client
 * component that imported it would ship the whole family to the browser.
 * Client components use BerryIconSvg with the one drawing they need.
 */
export default function BerryIcon({ name, size, className, title }: BerryIconProps) {
    return (
        <BerryIconSvg size={size} className={className} title={title}>
            {DRAWINGS[name]}
        </BerryIconSvg>
    );
}
