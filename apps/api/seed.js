import { prisma } from './db.js';
import { hashPassword } from './password.js';

const users = [
  ['Avinash Ranga', '9971074104', 'SUPER_ADMIN', 'AVINASH_PASSWORD'],
  ['Shubham Goel', '8800332049', 'ADMIN', 'SHUBHAM_PASSWORD'],
  ['Rahul Jha', '8171986345', 'ADMIN', 'RAHUL_PASSWORD'],
  ['Aviral Bharadwaj', '7838796595', 'ADMIN', 'AVIRAL_PASSWORD'],
];

try {
  const existing = await prisma.user.findMany({ select: { mobile: true } });
  const pending = users.filter(([, mobile]) => !existing.some(user => user.mobile === mobile));
  const passwords = pending.map(([, , , variable]) => process.env[variable]);
  if (passwords.some(password => !password || password.length < 12 || password.length > 128)) {
    throw new Error('Set a 12-128 character password for each account being created.');
  }
  if (new Set(passwords).size !== passwords.length) {
    throw new Error('Choose a different initial password for each account.');
  }
  const data = await Promise.all(pending.map(async ([name, mobile, role], index) => ({
    name, mobile, role, passwordHash: await hashPassword(passwords[index]),
  })));
  if (data.length) await prisma.user.createMany({ data, skipDuplicates: true });
  console.log('Initial accounts are ready.');
} finally {
  await prisma.$disconnect();
}
