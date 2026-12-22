# Gordian

**Gordian is an unofficial, personal fork based on the [T3 Code](https://github.com/pingdotgg/t3code) source code. It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc.** T3 Code and its marks belong to T3 Tools, Inc. See [TRADEMARK.md](./TRADEMARK.md).

## What it adds

- A flat thread list ordered by state, with the project on each row (switchable to the original look).
- State colors, a daily report, a task list that starts threads, and a Skills launcher.
- Closing a thread from the header, and usage limits in the top bar.

## Build (Windows)

```sh
pnpm install
pnpm run dist:desktop:win:x64
```

The installer is written to `release/`. The source code is under the [MIT License](./LICENSE).
