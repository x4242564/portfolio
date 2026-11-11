import * as readline from 'node:readline/promises';
import { argv, execPath, stdin as input, stdout as output } from 'node:process';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { hashPassword } from '../api/services/password.ts';

const MIN_PASSWORD_LENGTH = 12;
const SQL_PATH = '.wrangler/new-user.sql';

// Wraps a value in single quotes for SQL, doubling any quotes inside it
function sqlString(value: string): string {
    return `'${value.replaceAll("'", "''")}'`;
}

const target = argv.includes('--remote') ? '--remote' : '--local';
const rl = readline.createInterface({ input, output });

try {
    console.log(`Creating a user in the ${target.slice(2)} database`);

    const displayName = (await rl.question('Display name: ')).trim();
    if (!displayName) throw new Error('Display name cannot be empty');

    const email = (await rl.question('Email: ')).trim();
    if (!email.includes('@')) throw new Error('Email must contain an @');

    const password = await rl.question('Password: ');
    if (password.length < MIN_PASSWORD_LENGTH) {
        throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    const confirm = await rl.question('Confirm password: ');
    if (password !== confirm) throw new Error('Passwords do not match');

    const passwordHash = await hashPassword(password);

    const sql =
        'INSERT INTO user_account (email, display_name, password_hash) ' +
        `VALUES (${sqlString(email)}, ${sqlString(displayName)}, ${sqlString(passwordHash)});`
    ;

    mkdirSync('.wrangler', { recursive: true });
    writeFileSync(SQL_PATH, sql);

    try {
        const result = spawnSync(
            execPath,
            ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'portfolio', target, '--file', SQL_PATH],
            { stdio: 'inherit' },
        );
        if (result.status !== 0) {
            throw new Error('wrangler could not insert the user (is that email already taken?)');
        }
    } finally {
        unlinkSync(SQL_PATH);
    }
    console.log(`Created ${displayName} <${email}>`);

} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
} finally {
    rl.close();
}
