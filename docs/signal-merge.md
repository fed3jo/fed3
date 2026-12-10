# WhatsApp to Signal merge

`npm run signal:merge` adds a one-to-one WhatsApp export, with its media, to a Signal on-device backup
in the folder format (`SignalBackups/signal-backup-…`) that Android and iPhone share. iPhone has it since Signal 8.30.

```
npx -y tsx@4 scripts/signal-merge/index.ts
```

It needs no `npm install`, and it asks for the WhatsApp ZIP, the `SignalBackups` folder and the recovery key. The steps
for visitors are in `components/toolkit/SignalTransferGuide.tsx`.

Optional: `--chat <WhatsApp ZIP>`, `--backup <SignalBackups folder>`, `--out <new folder>`, `--contact <Signal name or +number>`, `--me <your WhatsApp name>`, `--tz <time zone of the phone>`, `--yes`.

- The original backup is only read. The result goes to a new folder and is reopened and checked before it gets its final name.
- The recovery key is asked for on screen. It is never an argument, so it does not end up in the shell history.
- Running it twice does not duplicate messages.
- WhatsApp exports minutes only. Messages that share a minute are spaced one millisecond apart, because Signal drops two messages with the same sender, chat and time.
- Messages you sent are marked "sent": the export says nothing about delivery or reading.
- Not supported: groups, Signal cloud backups, and the old single-file `.backup`.

Code: `lib/toolkit/signal-backup/` (`container.ts` encryption, `frames.ts` reading, `merge.ts` conversion,
`validate.ts` the checks libsignal makes). Tests: `signal-container.unit.spec.ts`, `signal-merge.unit.spec.ts`.

A full transfer has been done on a real Android phone. The iPhone side is checked against Signal-iOS source
(`LocalFileBackupManager`, `AttachmentManagerImpl`, December 2026) and unit tests, not yet on a real iPhone.

The format was written from Signal's public source (Signal-Android `LocalArchiver`, libsignal 0.109.2
`message-backup`). The encryption is tested against libsignal's published vectors and its own encrypted sample.
