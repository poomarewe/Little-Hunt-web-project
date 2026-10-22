import { createInterface } from 'node:readline/promises';
import { emitKeypressEvents } from 'node:readline';
import { stdin, stdout } from 'node:process';
async function hiddenPassword() {
  if (!stdin.isTTY)
    throw new Error(
      'Use an interactive terminal or ADMIN_EMAIL and ADMIN_PASSWORD environment variables',
    );
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.resume();
  stdout.write('Password (at least 8 characters): ');
  return new Promise<string>((resolve, reject) => {
    let value = '';
    const finish = () => {
      stdin.setRawMode(false);
      stdin.removeListener('keypress', onKey);
      stdin.pause();
      stdout.write('\n');
    };
    const onKey = (text: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === 'c') {
        finish();
        reject(new Error('Cancelled'));
        return;
      }
      if (key.name === 'return') {
        finish();
        resolve(value);
        return;
      }
      if (key.name === 'backspace') {
        if (value) {
          value = [...value].slice(0, -1).join('');
          stdout.write('\b \b');
        }
        return;
      }
      if (text && !key.ctrl && text.charCodeAt(0) >= 32) {
        value += text;
        stdout.write('*');
      }
    };
    stdin.on('keypress', onKey);
  });
}
export async function adminInput() {
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD)
    return {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      name: process.env.ADMIN_NAME || 'Administrator',
    };
  if (!stdin.isTTY) throw new Error('Interactive terminal required');
  const prompt = createInterface({ input: stdin, output: stdout });
  const email = await prompt.question('Admin email: ');
  const name = await prompt.question('Display name: ');
  prompt.close();
  const password = await hiddenPassword();
  return { email, name: name || 'Administrator', password };
}
