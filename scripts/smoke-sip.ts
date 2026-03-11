import { validateSIPConfig } from '@/lib/sip-validate';

function main() {
  try {
    validateSIPConfig({ websocketUrl: 'ws://insecure.example/ws' } as any, { nodeEnv: 'production' });
    process.exitCode = 1;
  } catch {
    console.log('ok');
  }
}

main();
