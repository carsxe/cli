/** Make the CLI think that a person is at the terminal. Answers still come from `input`. */
process.stdin.isTTY = true;
process.stderr.isTTY = true;
