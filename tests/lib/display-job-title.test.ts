/**
 * displayJobTitle (lib/display-job-title.ts): the job title as a person reads it.
 *
 * This file ships byte for byte beside the module in every code base that
 * prints these titles, so every site is held to the same cases.
 *
 * REAL_TITLES are titles from the live postings of the seven sites (the
 * export of 2026-12-01), each with the title a reader should see. KEPT_WHOLE
 * are the credentials and hyphenated words that must never be split.
 */
import { describe, expect, it } from 'vitest';
import { displayJobTitle } from '@/lib/display-job-title';

type Site = 'pa' | 'np' | 'pmhnp' | 'therapist' | 'slp' | 'crna' | 'aba';

const REAL_TITLES: ReadonlyArray<readonly [Site, string, string]> = [
    ['pa', "NP / Nurse Practitioner / Indiana / Locum tenens / Locums NP/PA Job in Indiana Job", "Locums NP/PA"],
    ['pa', "PA / Pulmonology / North Carolina / Locum or Permanent / Critical Care Physician Assistant Job near Fayetteville, North Carolina Job", "Critical Care Physician Assistant"],
    ['pa', "NP / Oncology / New York / Locum tenens / Locums NP/PA-Oncology Job in New York Job", "Locums NP/PA, Oncology"],
    ['pa', "Physician Assistant - Neurosurgery - Rotating - NYP/Columbia University Medical Center", "Physician Assistant, Neurosurgery, Rotating, NYP/Columbia University Medical Center"],
    ['pa', "APP - Physician Assistant or Nurse Practitioner | Neurology for Stroke Clinic", "APP, Physician Assistant or Nurse Practitioner, Neurology for Stroke Clinic"],
    ['pa', "Advanced Practice Provider- Urgent Care- St. Luke's (PRN)", "Advanced Practice Provider, Urgent Care, St. Luke's (PRN)"],
    ['pa', "Physician Assistant II-Outpatient Nephrology", "Physician Assistant II, Outpatient Nephrology"],
    ['pa', "Surgical Oncology Nurse Practitioner/Physician Assistant - Rockford, IL $100,000 - $150,000", "Surgical Oncology Nurse Practitioner/Physician Assistant, Rockford, IL $100,000 to $150,000"],
    ['pa', "NP or PA- Cardiac Surgery Step Down Unit--NIGHTS ONLY-MGH", "NP or PA, Cardiac Surgery Step Down Unit, NIGHTS ONLY-MGH"],
    ['pa', "Urgent Care Care APRN / PA-C - Rockingham NC (Immediate 10K Sign on Bonus)", "Urgent Care APRN / PA-C, Rockingham NC (Immediate 10K Sign on Bonus)"],
    ['pa', "HYBRID Remote Primary Care Physician Assistant - Bilingual Spanish (Downtown Manhattan - must live in NYC metro))", "HYBRID Remote Primary Care Physician Assistant, Bilingual Spanish (Downtown Manhattan, must live in NYC metro)"],
    ['pa', "In-Home Nurse Practitioner or Physician Assistant (Per Diem) - Portland, OR", "In-Home Nurse Practitioner or Physician Assistant (Per Diem), Portland, OR"],
    ['pa', "PA / Physician Assistant / Colorado / Locum or Permanent / Government Health and Disability Exam Job", "Physician Assistant, Government Health and Disability Exam"],
    ['pa', "NP / PA / Urgent Care / Oregon / Locum or Permanent / in Eugene, Oregon Job", "Urgent Care NP / PA in Eugene, Oregon"],
    ['pa', "Physician / Emergency Medicine / Michigan / Locum or Permanent / Physician / Family Practice / Michigan / Locum or Permanent / MD-DO-PA-NP Grand Rapids Clinic Job", "MD-DO-PA-NP Grand Rapids Clinic"],
    ['pa', "Physician Assistant or Nurse Practitioner - GI-Hospitalist - Oklahoma City, OK", "Physician Assistant or Nurse Practitioner, GI-Hospitalist, Oklahoma City, OK"],
    ['np', "NP / Critical Care / Ohio / Locum tenens / Nurse Practitioner - Neurocritical Care Job", "Nurse Practitioner, Neurocritical Care"],
    ['np', "NP / Psychiatry/ Oregon / Permanent / Psychiatric Nurse Practitioner Job", "Psychiatric Nurse Practitioner"],
    ['np', "Dermatology NP/PA - Established Practice - Nyack, NY", "Dermatology NP/PA, Established Practice, Nyack, NY"],
    ['np', "Nurse Practitioner | 1099 Side Practice or Full Practice | Launch Your Own Women's Hormone & Functional Medicine Practice | Oswego \u00b7 Aurora \u00b7 Naperville, IL", "Nurse Practitioner, 1099 Side Practice or Full Practice, Launch Your Own Women's Hormone & Functional Medicine Practice, Oswego, Aurora, Naperville, IL"],
    ['np', "Primary Care APRN -North Bay Medical Arts, Newport Richey, Florida", "Primary Care APRN, North Bay Medical Arts, Newport Richey, Florida"],
    ['np', "Founding Nurse Practitioner, Hypermobility Concierge Medicine (Part time --> Full time)", "Founding Nurse Practitioner, Hypermobility Concierge Medicine (Part time to Full time)"],
    ['np', "Neonatal APP-- Contingent Grant Medical Center NICU", "Neonatal APP, Contingent Grant Medical Center NICU"],
    ['np', "Nurse Practitioner or Physician Assistant (Zephyrhills, FL (Pasco County)", "Nurse Practitioner or Physician Assistant (Zephyrhills, FL (Pasco County))"],
    ['np', "CRNA- Up to $396(k) with 8 Weeks Off- No CALL, NIGHTS, WEEKENDS OR HOLIDAYS-Christus Spohn South", "CRNA, Up to $396(k) with 8 Weeks Off, No CALL, NIGHTS, WEEKENDS OR HOLIDAYS, Christus Spohn South"],
    ['np', "NP / Family Practice / California / Locum tenens / ASAP NEED NP / FNP / California / Locum tenens / Pick your own schedule! FNP NEEDED! Job Job", "Pick your own schedule! FNP NEEDED!"],
    ['np', "CRNA / Anesthesiology / Arkansas / Permanent / CRNA Job in Arkansas Job", "Anesthesiology CRNA"],
    ['np', "NP / Nurse Practitioner / Massachusetts / Permanent / . Job", "Nurse Practitioner"],
    ['pmhnp', "NP / Psychiatry / Florida / Locum tenens / Psychiatric Nurse Practitioner need for inpatinet in Orlando Job", "Psychiatric Nurse Practitioner need for inpatinet in Orlando"],
    ['pmhnp', "NP / Nurse Practitioner / Arizona / Locum or Permanent / Outpatient PMHNP Job", "Outpatient PMHNP"],
    ['pmhnp', "Illinois | Full-Time - Psychiatric Mental Health Nurse Practitioner, PMHNP, Telehealth Addiction & Mental Health Care", "Illinois, Full-Time, Psychiatric Mental Health Nurse Practitioner, PMHNP, Telehealth Addiction & Mental Health Care"],
    ['pmhnp', "Psychiatric Mental Health Nurse Practitioner - PMHNP - Hybrid", "Psychiatric Mental Health Nurse Practitioner, PMHNP, Hybrid"],
    ['pmhnp', "Psychiatric Mental Health Nurse Practitioner (PMHNP) -Online Faculty (part-time)", "Psychiatric Mental Health Nurse Practitioner (PMHNP), Online Faculty (part-time)"],
    ['pmhnp', "Psychiatric Mental Health Nurse Practitioner(PMHNP)-Westmount and Elmwood Park ,IL", "Psychiatric Mental Health Nurse Practitioner (PMHNP), Westmount and Elmwood Park, IL"],
    ['pmhnp', "NP / Psychiatry / Connecticut / Locum tenens / Locum PMHNP - Psychiatry Job in CT Job", "Locum PMHNP, Psychiatry"],
    ['pmhnp', "NP / Psychiatry / Alabama / Locum tenens / Psychiatry Job Job", "Psychiatry NP"],
    ['pmhnp', "Psychiatric Nurse Practitioner (PMHNP) - Child/Adolescent", "Psychiatric Nurse Practitioner (PMHNP), Child/Adolescent"],
    ['pmhnp', "Psychiatric Mental Health Nurse Practitioner/ Outpatient clinic/Full-Time Employment/Lecanto,FL", "Psychiatric Mental Health Nurse Practitioner/ Outpatient clinic/Full-Time Employment/Lecanto, FL"],
    ['therapist', "Psy.D / Psychologist / Pennsylvania / Permanent / Psychologist (Licensed) Job", "Psychologist (Licensed)"],
    ['therapist', "Psy.D / Oregon / Permanent / $90K LCSW Opportunity 4-Day Work Week Pacific Northwest Job", "$90K LCSW Opportunity 4-Day Work Week Pacific Northwest"],
    ['therapist', "Licensed Marriage Family Therapist (LMFT) | $73,900 to $111,600", "Licensed Marriage Family Therapist (LMFT), $73,900 to $111,600"],
    ['therapist', "Teletherapy Therapist, APC Only | Flexible Hours |", "Teletherapy Therapist, APC Only, Flexible Hours"],
    ['therapist', "Case Therapist II-Crisis Services Casual Rotating Shift", "Case Therapist II, Crisis Services Casual Rotating Shift"],
    ['therapist', "Social Worker - Inpatient Psychiatry - Westchester - Per Diem Hours of Operation, Monday - Friday , 8:30 - 4:30", "Social Worker, Inpatient Psychiatry, Westchester, Per Diem Hours of Operation, Monday to Friday, 8:30 to 4:30"],
    ['therapist', "26-1849 Mental Health Therapist AMHS/Case Management Team 3 - $2,000 or $4,000 Sign On Bonus!", "26-1849 Mental Health Therapist AMHS/Case Management Team 3, $2,000 or $4,000 Sign On Bonus!"],
    ['therapist', "Licensed Clinician LCSW \u00b7 LMFT \u00b7 LPCC \u00b7 Licensed Psychologist (PsyD/PhD) (Santa Ana Area)", "Licensed Clinician LCSW, LMFT, LPCC, Licensed Psychologist (PsyD/PhD) (Santa Ana Area)"],
    ['therapist', "Community Care | ACT Team Therapist -- Your Expertise Matters Here", "Community Care, ACT Team Therapist, Your Expertise Matters Here"],
    ['therapist', "Psychologist - Child Study Study - Behavioral & Developmental Pediatrics", "Psychologist, Child Study, Behavioral & Developmental Pediatrics"],
    ['therapist', "Clinical Psychologist - Clinical Psychologist", "Clinical Psychologist"],
    ['therapist', "Clinical Psychologist - Bend OR", "Clinical Psychologist, Bend OR"],
    ['therapist', "Mental Health Therapist II - Saturday 7:00am - 7:00pm", "Mental Health Therapist II, Saturday 7:00am to 7:00pm"],
    ['slp', "Speech Language Pathologist | SLP", "Speech Language Pathologist, SLP"],
    ['slp', "Speech-Language Pathologist - Outpatient Pediatrics - FT - Days - $10K Sign on Bonus - Wellington - JDCH", "Speech-Language Pathologist, Outpatient Pediatrics, FT, Days, $10K Sign on Bonus, Wellington, JDCH"],
    ['slp', "Speech Pathologist- Long Term Care (Full-Time, Days)", "Speech Pathologist, Long Term Care (Full-Time, Days)"],
    ['slp', "SLP-Speech Language Pathologist - School Based Pediatrics", "SLP, Speech Language Pathologist, School Based Pediatrics"],
    ['slp', "SLP-Assistant Home Health - Fort Worth", "SLP-Assistant Home Health, Fort Worth"],
    ['slp', "2026 - 2027 Special Education - Speech Pathology Assistant", "2026 to 2027 Special Education, Speech Pathology Assistant"],
    ['slp', "Travel Speech Language Pathologist Acute Care Job", "Travel Speech Language Pathologist Acute Care"],
    ['slp', "Speech Language Pathologist - Part - Time, Tinton Falls NJ", "Speech Language Pathologist, Part-Time, Tinton Falls NJ"],
    ['slp', "Speech Language Pathologist - Speech Language Pathologist", "Speech Language Pathologist"],
    ['slp', "- Speech-Language Pathologist (SLP) - Fulfilling Career", "Speech-Language Pathologist (SLP), Fulfilling Career"],
    ['slp', "Speech Language Pathologist - -", "Speech Language Pathologist"],
    ['crna', "CRNA / Anesthesiology / Texas / Locum or Permanent / Certified Registered Nurse Anesthetist (CRNA) Job", "Certified Registered Nurse Anesthetist (CRNA)"],
    ['crna', "CRNA / Anesthesiology / Kentucky / Locum tenens / CRNA Job Job", "Anesthesiology CRNA"],
    ['crna', "CRNA / Anesthesiology / Minnesota / Locum tenens / Lucrative Anesthesiology Locums in Shakopee, MN Job", "Anesthesiology CRNA, Lucrative Anesthesiology Locums in Shakopee, MN"],
    ['crna', "CRNA / Georgia / Locum Tenens Job", "CRNA, Locum Tenens"],
    ['crna', "CRNA | Anesthesia - Independent No Call", "CRNA, Anesthesia, Independent No Call"],
    ['crna', "Certified Registered Nurse Anesthetist - CRNA - Per Diem- NYP/ Columbia University Irving Medical Center", "Certified Registered Nurse Anesthetist, CRNA, Per Diem, NYP/ Columbia University Irving Medical Center"],
    ['crna', "CRNA-Pain Management", "CRNA, Pain Management"],
    ['crna', "Locum Certified Registered Nurse Anesthetist (CRNA) job in Coldwater, MI - Make $210/hr - $220/hr", "Locum Certified Registered Nurse Anesthetist (CRNA) job in Coldwater, MI, Make $210/hr to $220/hr"],
    ['crna', "CRNA / Anesthesiology / Michigan / Locum tenens / CRNA Locums Job in Michigan Full-Time or Part-Time 12/28/2026 - 1/31/2027 Job", "CRNA Locums Job in Michigan Full-Time or Part-Time 12/28/2026 to 1/31/2027"],
    ['crna', "Rochester, Indiana, CRNA Job", "Rochester, Indiana, CRNA"],
    ['crna', "CRNA- Scenic Mountain Medical Center | CRNA-Only, Comp up to $580,000 and Consistent Early Out Days!", "CRNA, Scenic Mountain Medical Center, CRNA-Only, Comp up to $580,000 and Consistent Early Out Days!"],
    ['aba', "Board Certified Behavior Analyst | BCBA", "Board Certified Behavior Analyst, BCBA"],
    ['aba', "Behavior Technician (RBT/BT) | San Marcos, TX | $17-$30/hr | Mon-Fri 11am-2pm and 4-6pm", "Behavior Technician (RBT/BT), San Marcos, TX, $17-$30/hr, Mon-Fri 11am-2pm and 4-6pm"],
    ['aba', "Child Autism Specialist - We Train You", "Child Autism Specialist, We Train You"],
    ['aba', "REGISTERED BEHAVIOR TECHNICIAN / RBT- PART TIME (CHILDREN AFTERNOONS)", "REGISTERED BEHAVIOR TECHNICIAN / RBT, PART TIME (CHILDREN AFTERNOONS)"],
    ['aba', "Behavior Analyst (BCBA) (LEAP-Greenspring Campus)", "Behavior Analyst (BCBA) (LEAP, Greenspring Campus)"],
    ['aba', "Behavior Technician ($22 - $25 per hour)", "Behavior Technician ($22 to $25 per hour)"],
    ['aba', "Board Certified Behavior Analyst (BCBA) \u2022 Flexible Schedule!", "Board Certified Behavior Analyst (BCBA), Flexible Schedule!"],
    ['aba', "Registered Behavior Technician (RBT) Job", "Registered Behavior Technician (RBT)"],
    ['aba', "Board Certified Behavior Analyst (BCBA", "Board Certified Behavior Analyst (BCBA)"],
    ['aba', "Center - Based Behavior Technician - Entry Level", "Center-Based Behavior Technician, Entry Level"],
    ['aba', "Child Behavior Therapist (RBT) Part-time 12 pm - 4 pm", "Child Behavior Therapist (RBT) Part-time 12 pm to 4 pm"],
];

const KEPT_WHOLE: readonly string[] = [
    'Physician Assistant (PA-C)',
    'NP-C Family Nurse Practitioner',
    'FNP-C Nurse Practitioner, Primary Care',
    'AGNP-C Adult Gerontology Nurse Practitioner',
    'PMHNP-BC Psychiatric Nurse Practitioner',
    'FNP-BC or ANP-BC Nurse Practitioner',
    'CCC-SLP Speech-Language Pathologist',
    'BCBA-D Clinical Director',
    'LCSW-C Therapist',
    'LPC-S Clinical Supervisor',
    'RBT Behavior Technician',
    'Full-Time In-Person Therapist',
    'Part-Time Follow-Up Clinic Physician Assistant',
    'Med-Surg Nurse Practitioner',
    'Child-Adolescent Therapist',
    'Board-Certified Behavior Analyst',
    'Non-Profit Clinic Counselor',
    'Bi-Lingual Speech Therapist',
    'Full- and Part-Time Speech Therapist',
    'NP/PA Urgent Care',
    'PMHNP/FNP Telehealth Provider',
    'OB-Gyn Nurse Practitioner',
    'Walla Walla Clinic Therapist',
    'Behavior Technician, $20-25/hr',
];

const SEPARATOR_DASH = /[\u2012-\u2015\u2212]|\s-\s/;

function words(text: string): number {
    return text.split(/[\s/]+/).filter((word) => /[A-Za-z0-9]/.test(word)).length;
}

describe('displayJobTitle', () => {
    it('holds real titles from all seven sites, and enough of them', () => {
        expect(REAL_TITLES.length).toBeGreaterThanOrEqual(60);
        expect(new Set(REAL_TITLES.map(([site]) => site)).size).toBe(7);
    });

    it.each(REAL_TITLES)('%s: %s', (_site, before, after) => {
        expect(displayJobTitle(before)).toBe(after);
    });

    it.each(KEPT_WHOLE)('keeps "%s" as it is', (title) => {
        expect(displayJobTitle(title)).toBe(title);
    });

    it('prints no dash between phrases, applies twice as once, and never shrinks a title below two words', () => {
        for (const [, before] of REAL_TITLES) {
            const after = displayJobTitle(before);
            expect(after, before).not.toMatch(SEPARATOR_DASH);
            expect(displayJobTitle(after), before).toBe(after);
            if (words(before) >= 2) expect(words(after), before).toBeGreaterThanOrEqual(2);
        }
    });

    it('rewrites en and em dashes: a range reads "to", every other one a comma', () => {
        expect(displayJobTitle('Psychiatric Nurse Practitioner \u2014 Remote \u2013 $80\u2013$95/hr'))
            .toBe('Psychiatric Nurse Practitioner, Remote, $80 to $95/hr');
    });

    it('a title too thin to clean keeps its words, with only its separators rewritten', () => {
        expect(displayJobTitle('CRNA Jobs')).toBe('CRNA Jobs');
        expect(displayJobTitle('PA-C - Job')).toBe('PA-C, Job');
    });

    it('an empty title stays empty', () => {
        expect(displayJobTitle('')).toBe('');
        expect(displayJobTitle('   ')).toBe('');
    });
});
