---
title: "Move your Windows PC to Linux over the holidays"
description: "A step-by-step plan for moving a Windows PC to Linux in a few days off: check the hardware, pick a distro, back up, try it, install, and set up the first week."
published: 2026-12-04
topic: beginners
alsoIn: ["hardware"]
type: guide
checked: 2026-12-04
---

You can move a Windows PC to Linux over a few days off: a weekend for the install, then a few days to settle in. You need two USB sticks of 8 GB or more, a second drive or cloud account for a backup, and a phone or cable for internet in case Wi-Fi doesn't work at first. You never have to remove Windows, and step 5 is the first one that can change your drive.

1. Check your hardware.
2. Pick a distro.
3. Back up everything you care about.
4. Try Linux from a USB stick.
5. Download, verify and install (this step can erase your drive).
6. Do the first-week setup.

## Who this is for

This is for someone with a Windows PC, desktop or laptop, who has never installed Linux. It fits you especially if your PC is on Windows 10.

Windows 10 support ended on October 14, 2025, according to Microsoft's [lifecycle page](https://learn.microsoft.com/en-us/lifecycle/products/windows-10-home-and-pro), so a Windows 10 PC that isn't enrolled in extended updates has had no security fixes for over a year. Microsoft's [Extended Security Updates page](https://www.microsoft.com/en-us/windows/extended-security-updates) says home PCs can enroll, free with settings sync, with Microsoft Rewards points or for a one-time fee, in a program that provides security fixes until October 12, 2027. Our [Windows switching page](/switch/windows/) shows the same end date. After October 12, 2027, no home Windows 10 PC gets updates from Microsoft, and PCs that aren't enrolled already get none. If your PC can't run Windows 11, it can still run Linux.

If you only use one app that has no Linux version, or one game blocked by anti-cheat, read the gaming section below before you commit. Keeping Windows for that one thing can be the right answer.

## What you need

| Item | Why |
|---|---|
| USB stick, 8 GB or more | To try and install Linux |
| Second USB stick, 8 GB or more | A Windows installation stick, in case you want Windows back |
| Separate drive or cloud account | Your backup |
| Network cable or phone with a USB cable | Internet if Wi-Fi doesn't work at first |

## 1. Check the hardware

Most PCs from the last ten years run Linux well, but a recommendation is not a guarantee. Our [getting started page](/switch/getting-started/#hardware) has a short hardware check. On Windows, look up three things.

| What to find | Where to look in Windows |
|---|---|
| Processor, memory and 32- or 64-bit | Settings → System → About |
| Graphics card | Task Manager → Performance → GPU |
| Wi-Fi chip | Device Manager → Network adapters |

Wi-Fi is the most common thing that doesn't work on first boot. Intel chips usually work out of the box. Some Broadcom chips and Realtek USB adapters need extra drivers, which distros that ship only free software leave out. Keep a network cable or phone USB tethering handy for the install.

Intel and AMD graphics and current NVIDIA cards work. Only older NVIDIA cards need a closer look, and the NVIDIA note in step 6 covers them.

## 2. Pick a distro

If you want a quick answer, take the three-question [distro picker](/pick/). If you'd rather browse, our [best Linux for beginners](/best/beginners/) page lists the options for a first-time user. Two other lists may apply:

- [Best Linux for old laptops](/best/old-laptop/) if your PC is more than a few years old or has little memory.
- [Best Linux for NVIDIA graphics cards](/best/nvidia/) if you have an NVIDIA card.

For people leaving Windows, our [switching page](/switch/windows/) suggests Linux Mint, Zorin OS and Kubuntu, which all put a Start menu, taskbar and system tray where you expect them. It also suggests Bazzite if you mostly game. The same page has a table of [Windows apps and their Linux alternatives](/switch/windows/#apps-h). Check it before you install, using the apps you actually use each week.

## 3. Back up first

Installing Linux can erase files if you pick the wrong disk option, so back up before you do anything else.

1. Copy documents, photos and anything else you can't replace to a separate drive or a backup service.
2. Open a few of the copied files to confirm they work.
3. If Windows drive encryption (BitLocker) is on, save the recovery key from your Microsoft account at [aka.ms/myrecoverykey](https://aka.ms/myrecoverykey). To keep Windows next to Linux, you may have to turn BitLocker off first; your distro's guide says how.
4. Note your product keys and software logins.
5. Make a Windows installation USB with [Microsoft's media creation tool](https://support.microsoft.com/en-us/windows/create-installation-media-for-windows-99a58364-8c02-206f-aa6f-40c3b507420d), on a second blank stick of at least 8 GB. Your file backup can't bring Windows itself back, and this stick can.

Don't skip the check in item 2 because the copy looked fine. A backup you haven't opened is a guess.

## 4. Try it from a USB stick

Most beginner distros can run from a USB stick as a live session, without touching your drive. Follow your distro's own instructions to write the image to the stick. This erases the USB stick, so use an empty one.

Start the PC from the stick, choose the try or live option, and test what you rely on: Wi-Fi, sound, the webcam, sleep and any accessories. A browser demo of a desktop shows you how it looks, not whether your hardware works, so use a real live session.

If something important doesn't work, try another distro before giving up. Hardware support differs between them.

## 5. Download, verify and install

Download the current 64-bit image from the distro's own website. Then [check the download](/guides/verify-download/). It takes about two minutes and confirms the file arrived complete and is the one the project published. A broken file can fail to install, and a swapped file could contain malware.

Then follow the project's official installation guide. Our [getting started page](/switch/getting-started/#downloads) links the guides for Linux Mint, Ubuntu and Bazzite. Plug a laptop in, unplug your backup drive, and leave Secure Boot on unless your distro's guide says otherwise. Don't choose an erase-disk or partitioning option until you understand what it does, and check the drive name and size on the installer's summary screen before you confirm. If you want to keep Windows for now, our [Windows switching page](/switch/windows/) says you can install Linux next to it and pick one each time you start the PC. Not every installer makes that easy, so read your distro's guide first.

## 6. The first week

**Updates.** Run the system update tool on the first day, and restart if it asks. Then turn on automatic updates if your distro offers them.

**Drivers.** Open the distro's driver or hardware settings tool and see whether it offers anything for your graphics card or Wi-Fi chip.

**NVIDIA.** NVIDIA's 580 driver is the last to support GTX 900 and GTX 10-series cards such as the GTX 1050 Ti, and newer drivers drop them. Stay on the 580 legacy driver. Rolling-release distros can switch you to a newer driver on update, so read their legacy-driver instructions first. Most GTX 700-series cards and older need even older drivers, which most current distros no longer ship. On Bazzite, GTX 900 and 10-series cards need the NVIDIA image without "-open", and most GTX 700-series cards and older aren't supported (the GTX 745, 750 and 750 Ti are covered by its legacy NVIDIA images), so consider Linux Mint or Debian instead.

**Apps.** From your distro's software store, install the Linux alternatives you picked in step 2. Open your real files in them before you delete anything from your backup. Where you used a Windows-only app, our app table marks which options run natively and which run through a compatibility layer such as Wine, which often works but can break after updates.

**Keep the backup for a while.** Leave it untouched for a few weeks, until you've used every part of your routine at least once.

## Gaming

Most Steam games run on Linux through Proton, but some online games block Linux through their anti-cheat, such as Valorant and Apex Legends. Check each game you care about on [ProtonDB](https://www.protondb.com/) and [AreWeAntiCheatYet](https://areweanticheatyet.com/) before you switch. Our [best Linux for gaming](/best/gaming/) page lists distros that set up Steam and current graphics drivers for you.

## If something goes wrong

| Problem | What to try |
|---|---|
| No Wi-Fi in the live session | Plug in a cable or tether your phone over USB, then look at the distro's driver tool. |
| The PC won't start from the USB stick | Restart and use the boot menu key for your PC, which varies by maker. Linux Mint's guide [lists the usual keys](https://linuxmint-installation-guide.readthedocs.io/en/latest/boot.html). |
| The screen is blank or garbled | Try the distro's safe-graphics option (Linux Mint calls it [compatibility mode](https://linuxmint-installation-guide.readthedocs.io/en/latest/boot_options.html)) or another distro before blaming the PC. |
| You change your mind | If you kept Windows, restart and choose it. If you didn't, reinstall Windows from the installation USB you made before installing, then copy your files back from the backup. |

## Official documentation

- [Linux Mint installation guide](https://linuxmint-installation-guide.readthedocs.io/en/latest/)
- [Ubuntu desktop installation tutorial](https://documentation.ubuntu.com/desktop/en/latest/tutorial/install-ubuntu-desktop/)
- [Bazzite installation guide](https://docs.bazzite.gg/General/Installation_Guide/)
- [Microsoft's Windows 10 Extended Security Updates page](https://www.microsoft.com/en-us/windows/extended-security-updates)

We last checked these steps on December 4, 2026, and recheck them at least every six months.
