import { hashPassword, verifyPassword } from '../api/services/password.ts';

import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

// Create the interface bound to terminal streams
const rl = readline.createInterface({ input, output });

try {
  const setPassword: string = await rl.question('Set password: ');

  const setHash = await hashPassword(setPassword)
  console.log(setHash)

  const inputPassword: string = await rl.question('Enter password: ');

  const inputHash = await hashPassword(inputPassword)
  console.log(inputHash)

  console.log("Password is " + await verifyPassword(inputPassword, setHash))

} finally {
  // Always close the interface to release the terminal stream
  rl.close();
}

