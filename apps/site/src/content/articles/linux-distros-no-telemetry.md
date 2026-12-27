---
title: "Which Linux distros have no telemetry?"
description: "Compare what reviewed Linux releases report by default, what requires consent, and what can still be sent after changing a setting."
published: 2026-11-18
topic: privacy
alsoIn: ["data"]
type: qa
question: "Which Linux distros have no telemetry?"
answer: "The answer depends on the release and edition. For example, Arch's minimal base does not include pkgstats, Debian 13.8 makes its package survey opt-in, and Fedora Workstation 45 includes limited install counting. See the telemetry reference for reviewed scopes and entries pending review."
distros: ["mint", "popos", "debian", "arch", "ubuntu", "fedora", "opensuse", "zorin", "mx", "elementary"]
---

The answer depends on the release and edition. We reviewed upstream build files, installer code and project documentation. Some entries remain pending because those sources did not establish the current defaults.

This covers what the operating system itself sends. Apps you install, such as a browser, Steam or Snap packages, have their own settings.

## The short list

| What it sends by default | Distros (examples) |
|---|---|
| **No usage reporting found** | Arch Linux minimal base, FreeBSD 15.2 base |
| **Opt-in reporting** | Debian 13.8 package survey, NixOS 26.11 with KDE Plasma, Slackware64 15.0 full KDE installation, Trisquel 12.0 Triskel |
| **Limited reporting** | Fedora Workstation 45 counts systems. Ubuntu Desktop 26.10 can send an opt-out notification. |
| **Usage or system data** | Registered RHEL 10 graphical installations, TrueNAS Community Edition 27.0.1, unmanaged ChromeOS 158 |

The full list, with the evidence and a link for each one, is on our [Linux distro telemetry page](/telemetry/).

## What "telemetry" means here

- **No usage reporting found:** the sources reviewed did not identify a usage reporter in the listed installation. Ordinary update and download traffic is outside this comparison.
- **Opt-in reporting:** the mechanism described requires consent or manual submission. Crash reports and usage feedback can have separate settings.
- **Limited reporting:** a count, identifier or opt-out notification can be sent without enabling detailed usage reports.
- **Usage data:** more than a count, such as hardware, storage or installed packages.

## What the settings control

| Distro | How |
|---|---|
| Fedora Workstation 45 | Set `countme=0` for the effective DNF repo IDs, including `fedora` and `updates`. Package downloads still work. |
| Bazzite and Aurora, reviewed KDE builds | `sudo systemctl mask --now rpm-ostree-countme.timer` stops the scheduled rpm-ostree count. Configure any separate host DNF counting in DNF. |
| openSUSE Leap 16.1 | Empty `/var/lib/zypp/AnonymousUniqueId` without deleting it. This suppresses the identifier; the distribution flavor can still be sent. |
| Debian 13.8 | Run `sudo dpkg-reconfigure popularity-contest` and answer no if the survey package is installed. |
| Ubuntu Desktop 26.10 | Decline Insights to stop detailed reports. An opt-out notification can still be sent. |
| TrueNAS Community Edition 27.0.1 | Clearing Usage Collection reduces scheduled reports. Denying the `usage` outbound activity blocks scheduled reports. The first-boot sender is separate. |

## How to check your own system

1. **Look for reporting packages.** On Debian and Ubuntu: `dpkg -l | grep -Ei 'popularity-contest|ubuntu-insights|ubuntu-report|apport|whoopsie'`. On Arch: `pacman -Q pkgstats` tells you whether that particular sender is installed.
2. **Look for the counter.** On Fedora-family systems: `grep countme /etc/yum.repos.d/*.repo`.
3. **Watch the network.** `sudo ss -tunp` lists open connections and which program owns each one. Anything that isn't your browser, your apps or an update check is worth a look.

A clean list is a good sign, but it isn't proof. A program can still connect for its own reasons, which is why the network check matters.

## Sources and method

The [telemetry page](/telemetry/) gives the upstream source, the release or edition reviewed, and the evidence-check date for each entry. An entry marked pending does not have enough evidence for a current classification.

If you pick a distro for privacy, the [best Linux for privacy](/best/privacy/) page ranks the options.
