import dotenv from 'dotenv';

dotenv.config();

function requiredCredential(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}. Set it in .env.`);
  }
  return value;
}

export const config = {
  appUrl: process.env.APP_URL || 'http://localhost:3001',
  bffUrl: process.env.BFF_URL || 'http://localhost:8090',
  claimsUrl: process.env.CLAIMS_URL || 'http://localhost:8080',
  users: {
    admin: {
      get email() {
        return requiredCredential('ADMIN_EMAIL');
      },
      get password() {
        return requiredCredential('ADMIN_PASSWORD');
      },
      role: 'ADMIN',
    },
    claimant: {
      get email() {
        return requiredCredential('CLAIMANT_EMAIL');
      },
      get password() {
        return requiredCredential('CLAIMANT_PASSWORD');
      },
      role: 'CLAIMANT',
    },
    claimantB: {
      get email() {
        return requiredCredential('CLAIMANT_B_EMAIL');
      },
      get password() {
        return requiredCredential('CLAIMANT_B_PASSWORD');
      },
      role: 'CLAIMANT',
    },
  },
};
