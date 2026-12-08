import { prisma } from './db.js';
import { hashPassword } from './password.js';

const users = [
  ['Avinash Ranga', '9971074104', 'SUPER_ADMIN', 'AVINASH_PASSWORD'],
  ['Shubham Goel', '8800332049', 'ADMIN', 'SHUBHAM_PASSWORD'],
  ['Rahul Jha', '8171986345', 'ADMIN', 'RAHUL_PASSWORD'],
  ['Aviral Bharadwaj', '7838796595', 'ADMIN', 'AVIRAL_PASSWORD'],
];

try {
  const passwords = users.map(([, , , variable]) => process.env[variable]);
  const missingPasswords = users
    .filter((_, index) => !passwords[index])
    .map(([, , , variable]) => variable);
  if (missingPasswords.length) {
    throw new Error(`Set a password for each account: ${missingPasswords.join(', ')}.`);
  }
  if (new Set(passwords).size !== passwords.length) {
    throw new Error('Choose a different initial password for each account.');
  }
  const data = await Promise.all(users.map(async ([name, mobile, role], index) => ({
    name, mobile, role, passwordHash: await hashPassword(passwords[index]),
  })));
  await prisma.$transaction([
    prisma.user.deleteMany({ where: { mobile: { in: users.map(([, mobile]) => mobile) } } }),
    prisma.user.createMany({ data }),
  ]);
  console.log('Initial accounts are ready.');
} finally {
  await prisma.$disconnect();
}
