import credentials from '../credentials.js';

import { exec as execAsync } from 'child_process';
import { promisify } from 'util';

const exec = promisify(execAsync);

function execCmd(description, cmd) {
  console.log(`\n${description}\n`);
  console.log(cmd);
  return exec(cmd)
    .then(({ stdout, stderr }) => {
      console.log(stdout);
      console.error(stderr);
    })
    .catch( error => {
      console.error(error);
    });
}

async function main() {
  const newDBSql = `
    DROP DATABASE IF EXISTS ${credentials.mysql.database};
    CREATE DATABASE ${credentials.mysql.database};
`;

  await execCmd('Creating a new foodbank database', `echo "${newDBSql}" | sudo mysql`);
  await execCmd(
    'Creating database structures',
    `sudo mysql ${credentials.mysql.database} < data-scripts/latest_schema.sql`
  );
  await execCmd('Populating fact tables', `sudo mysql ${credentials.mysql.database} < data-scripts/fact-tables.sql`);

  const createUserSql = `
    DROP USER IF EXISTS '${credentials.mysql.user}'@'%';
    CREATE USER
    '${credentials.mysql.user}'@'%' IDENTIFIED BY '${credentials.mysql.password}';
    GRANT ALL PRIVILEGES ON foodbank.* TO '${credentials.mysql.user}'@'%';
  `;
  await execCmd('Creating db user', `echo "${createUserSql}" | sudo mysql`);
  console.log('\nDONE!\n');
}


main().catch(error => {
  console.error(error);
  process.exit(1);
});


