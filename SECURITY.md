# Security

Report a vulnerability privately through [GitHub's private vulnerability reporting](https://github.com/priemskiyyy/dock/security/advisories/new), not in a public issue. Include the version, the sender, and the smallest example that shows the problem, with secrets, addresses and personal data removed.

A webhook is stored whole in the table `jobs` of your database, with everything that its sender wrote about your customers. `forget` of Relay removes it when it has been done for 90 days, or for as long as `keep` says, and one that failed stays until somebody replays or dismisses it. The secrets of the senders are never stored.

Without `onReceive`, some clients write the whole webhook into the message of an error, and Dock gives that to the console. When nobody may read that in your logs, say there what to print.
