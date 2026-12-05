---
title: "Linux gaming in 2026: Proton, Steam Deck and anti-cheat"
description: "How Windows games run on Linux through Proton, how to read ProtonDB ratings, which anti-cheat still blocks games, and what to check before you switch."
published: 2026-12-04
topic: gaming
type: guide
checked: 2026-12-04
distros: ["bazzite", "nobara", "popos", "cachyos"]
---

Many Windows games on Steam now run on Linux through Proton, with no copy of Windows needed, but online games with anti-cheat are the main exception. This guide explains how that works, how to check a game before you switch, and what to set up first. You need a PC with a Vulkan-capable graphics card and a Steam account.

## How Windows games run on Linux

Steam's compatibility tool is called [Proton](https://github.com/ValveSoftware/Proton). Valve describes it as a tool that lets Windows-only games run on Linux, and it uses Wine to do so. Steam ships its own copy, and [Valve's repository](https://github.com/ValveSoftware/Proton) says most people should use that one.

Two pieces inside Proton matter for graphics. [DXVK](https://github.com/doitsujin/dxvk) translates Direct3D 8 to 11 into Vulkan, and [vkd3d-proton](https://github.com/HansKristian-Work/vkd3d-proton) does the same for Direct3D 12. The game makes its usual Windows graphics calls, and your graphics card receives Vulkan commands it already understands.

Because of that, the game's developer does no porting work. It also means your graphics driver needs good Vulkan support, which is why the driver section below matters.

## How to read a ProtonDB rating

[ProtonDB](https://www.protondb.com/) collects player reports for each game and turns them into a rating. Look at three things before you trust it.

- **The tier.** A game with its own Linux version is labeled Native. Windows games get a tier: Platinum at the top, then Gold, Silver and Bronze, down to Borked, which means the game doesn't work.
- **The number of reports.** A Gold rating from 1,000 reports tells you more than one from five.
- **The date and the setup.** Read the newest reports and check which GPU, driver and Proton version the player used. A report from years ago may no longer apply.

ProtonDB is a hobby project built on player reports, and ratings drift as games and Proton update, so a rating can be out of date.

## Anti-cheat is the real gap

Single-player games rarely have trouble. Online games are different, because anti-cheat software has to inspect your system, and some of it only works on Windows.

[AreWeAntiCheatYet](https://areweanticheatyet.com/) is a crowd-sourced list of games that use anti-cheat and how they behave on Linux. When we looked on December 4, 2026, it tracked 1,167 games:

| Status on the tracker | Games |
|---|---|
| Supported | 196 |
| Running | 281 |
| Planned | 2 |
| Broken | 636 |
| Denied | 52 |

Three patterns explain most of that list:

- **Kernel-level systems** such as Riot Vanguard are marked Denied for Valorant, and EA's anti-cheat is marked Denied for Battlefield 2042. These games don't run on Linux at all.
- **Easy Anti-Cheat and BattlEye** can run on Linux, but only when the publisher turns on that support. Halo: The Master Chief Collection and Dead by Daylight are listed as Supported with Easy Anti-Cheat. Some games using the same software are still Broken, because their publishers haven't done it.
- **Per-game exceptions.** The tracker's notes on individual games differ widely, so look up the exact title.

This is mostly a property of the game, not of the distro you pick. One new exception is Fortnite: [Epic's Linux beta](https://onlineservices.epicgames.com/news/eac-linux-v2-brings-fortnite-to-linux-in-beta), which started on December 2, 2026, only runs on distros with Secure Boot set up the way Epic requires, and not yet on the Steam Deck. If a game you play every week is blocked, keeping Windows for that game can be the right answer.

## Steam Deck shows the model works

The Steam Deck runs SteamOS, a Linux system, and [Valve says](https://www.steamdeck.com/en/software) SteamOS comes with Proton so games run without porting work. Valve's [Deck Verified program](https://www.steamdeck.com/en/verified) rates games as Verified, Playable, Unsupported or Unknown. To earn Verified, a game that runs through Proton must have all its middleware supported by Proton, and Valve says that includes anti-cheat.

That is useful beyond the Deck. A Verified badge tells you the game, its launcher and its anti-cheat all work on the Deck's Linux system, which is a good sign for a desktop PC. The Deck also uses [RADV](https://docs.mesa3d.org/drivers/radv.html), the open-source Mesa Vulkan driver for AMD graphics, which shows the open driver stack can carry a large game library.

## Graphics drivers

| Graphics card | Driver | What to do |
|---|---|---|
| AMD | Mesa (RADV), included in most distros | Keep Mesa recent |
| Intel | Mesa, included in most distros | Get the latest Mesa you can |
| NVIDIA, current cards | NVIDIA's own driver, 595 series or newer | Use your distro's NVIDIA option |
| NVIDIA GTX 900 and 10-series | NVIDIA 580 legacy driver | Stay on 580, and read the legacy-driver steps before updating |

AMD and Intel graphics use the open Mesa drivers, which most distros include. For AMD, [vkd3d-proton's own notes](https://github.com/HansKristian-Work/vkd3d-proton) call RADV the recommended driver and suggest a recent Mesa. For Intel they say to get the latest Mesa you can.

NVIDIA cards work too, with NVIDIA's own driver. The same notes recommend a recent driver, at least the 595 series. Older cards need care. Our [hardware notes](/switch/getting-started/#hardware) cover this: NVIDIA's [580 driver is the last to support](https://nvidia.custhelp.com/app/answers/detail/a_id/3142) GTX 900 and GTX 10-series cards, so those should stay on the 580 legacy driver, and rolling-release distros may try to move you to a newer one. That is below the 595 series recommended above, so newer Direct3D 12 games may not run well on those cards. If you have an older card, read the legacy-driver steps for your distro before updating.

## Picking a distro for gaming

You don't need a special distro, because Steam and Proton run on any mainstream one. A gaming distro saves setup time, with current drivers, Steam and controller support ready or a few clicks away.

Our [best Linux for gaming](/best/gaming/) page ranks the options and updates monthly. At the time of writing, [Bazzite](/distro/bazzite/) is first, followed by [Pop!_OS](/distro/popos/) and [Nobara](/distro/nobara/). [CachyOS](/distro/cachyos/) is fifth and is a rolling release, so it updates continuously and fits people who like to tinker. If you have an NVIDIA card, start with [best Linux for NVIDIA](/best/nvidia/).

That order is for gaming. Across all distros, their overall rank on our index looks like this:

[chart: rank bazzite cachyos]

## Before you switch

1. Write down the five games you play most. Look each one up on ProtonDB and AreWeAntiCheatYet.
2. Check your graphics card against the driver notes above, especially if it is an older NVIDIA model.
3. Try a distro from a live USB first, so you can test Wi-Fi, sound and graphics before installing.
4. Back up your files, then install the distro. Installing can erase a drive.
5. Install Steam and try your games.
6. Keep Windows available if a game you care about is Denied or Broken.

## Checking a game that has no PC release yet

We also keep a [PC check page for GTA VI](/can-i-run/gta-vi/). The game has no PC version yet, so the page compares your graphics card, processor and memory with an earlier Rockstar PC game and with console estimates, and it labels every estimate as an estimate. If Rockstar releases a PC version, the same ProtonDB and anti-cheat checks above are how you will judge it.

## If something goes wrong

| Problem | What to try |
|---|---|
| A game won't start | Check recent ProtonDB reports for the same graphics card, then try a different Proton version from the game's Properties in Steam. |
| It runs but stutters | DXVK's notes say shader compilation can cause stutter in games that compile at draw time, so give the first minutes some patience. |
| Online play fails with an anti-cheat error | Look the game up on AreWeAntiCheatYet. If it is Denied or Broken, no setting on your side will fix it. |

## Documentation and trackers

- [Proton on GitHub](https://github.com/ValveSoftware/Proton)
- [Steam Deck compatibility program](https://www.steamdeck.com/en/verified)
- [DXVK](https://github.com/doitsujin/dxvk) and [vkd3d-proton](https://github.com/HansKristian-Work/vkd3d-proton)
- [AreWeAntiCheatYet](https://areweanticheatyet.com/) and [ProtonDB](https://www.protondb.com/)
- [Mesa RADV driver](https://docs.mesa3d.org/drivers/radv.html)
