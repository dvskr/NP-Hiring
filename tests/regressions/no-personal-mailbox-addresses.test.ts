/**
 * The repository is public, so a personal inbox written into any tracked file
 * is published with it. Team members' personal addresses sat in a send
 * script, three runbooks and an ops script's lookup list, and two regression
 * tests quoted the very address they kept out of the code. Scripts now take
 * such addresses from the environment (scripts/_env-address-list.ts) and docs
 * name a role ("the team's test inbox").
 *
 * Every tracked text file outside tests/ is read. Test fixtures are left out:
 * they use made-up free-mail addresses (someone@, owner@) on purpose, to
 * exercise the business-domain rules.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { PERSONAL_MAILBOX, maskAddress } from '../helpers/personal-mailbox';

const ROOT = path.resolve(__dirname, '../..');
const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|pdf|woff2?|ttf|otf|eot|mp4|webm|mov|mp3|wav|zip|gz|tgz|br|wasm)$/i;

const trackedTextFiles = (): string[] =>
    execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
        .split('\0')
        .filter((file) => file !== '' && !file.startsWith('tests/') && !BINARY.test(file));

describe('no personal mailbox address in a tracked file', () => {
    const files = trackedTextFiles();

    it('reads the whole tracked tree', () => {
        expect(files.length).toBeGreaterThan(1500);
        expect(files).toContain('scripts/check-stranded-profiles.ts');
        expect(files).toContain('docs/AUDIT_RUNBOOK.md');
    });

    it('finds none in the app, the scripts or the docs', () => {
        const everyMatch = new RegExp(PERSONAL_MAILBOX.source, 'gi');
        const hits: string[] = [];
        for (const file of files) {
            const full = path.join(ROOT, file);
            if (!fs.existsSync(full)) continue;
            const text = fs.readFileSync(full, 'utf8');
            for (const match of text.matchAll(everyMatch)) {
                const line = text.slice(0, match.index).split('\n').length;
                hits.push(`${file}:${line} ${maskAddress(match[0])}`);
            }
        }
        expect(hits).toEqual([]);
    });

    it('the pattern catches the providers it names, and not example domains', () => {
        for (const address of ['first.last@gmail.com', 'someone@yahoo.co.uk', 'a.b@outlook.com', 'x@live.com', 'y@icloud.com']) {
            expect(address).toMatch(PERSONAL_MAILBOX);
        }
        for (const address of ['hr@clinic.example', 'support@board.example', 'someone@gmail.community']) {
            expect(address).not.toMatch(PERSONAL_MAILBOX);
        }
        expect(maskAddress('first.last@gmail.com')).toBe('fi***@gmail.com');
    });
});
