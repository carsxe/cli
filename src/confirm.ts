import * as readline from "readline";

/** Whether there is a person who can see the question and answer it. */
export function canConfirm(): boolean {
  return Boolean(process.stdin.isTTY && process.stderr.isTTY);
}

/**
 * Asks a yes/no question. Anything but "y" or "yes" is a no, and so are Ctrl+C
 * and Ctrl+D. Asks on stderr, so stdout stays valid JSON.
 */
export function confirm(question: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  return new Promise((resolve) => {
    rl.on("close", () => resolve(false));
    rl.question(`${question} [y/N] `, (answer) => {
      resolve(/^y(es)?$/i.test(answer.trim()));
      rl.close();
    });
  });
}
