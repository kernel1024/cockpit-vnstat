# Cockpit vnStat

![Vibecoded](https://img.shields.io/badge/vibecoded-100%25-yellowgreen)

A small, build-free Cockpit extension for live network throughput and persistent
per-interface traffic accounting. Works with Linux network interfaces, including
MBIM/WWAN modems, Ethernet, USB tethering, Wi-Fi, PPP and tunnels.

## Install

Requirements: Cockpit, iproute2 (`ip -j -s link show`), vnStat 2.x with JSON
schema 2, and GNU make/install. Node.js is needed only for tests. No npm,
JavaScript build, external CDN, custom backend or additional collection daemon.

Debian:

```sh
sudo apt install vnstat iproute2
sudo systemctl enable --now vnstat.service
```

Arch Linux:

```sh
sudo pacman -S vnstat iproute2
sudo systemctl enable --now vnstat.service
```

Check which interfaces are tracked:

```sh
ip -br link
vnstat --dbiflist
vnstat --json
```

If a desired interface is absent from vnStat's database, add it (substitute
its real interface name; skip if already tracked):

```sh
sudo vnstat --add -i wwan0
sudo systemctl restart vnstat.service
```

To monitor new interface names automatically, optionally set
`AlwaysAddNewInterfaces 1` in `/etc/vnstat.conf` and restart the service. This can
also track unwanted virtual interfaces, so explicit registration is preferable
on hosts with many bridges/tunnels. For historical resolution and retention,
see `man vnstat.conf`; the plugin does not change daemon configuration.

Install the Cockpit extension from this directory:

```sh
make test # optional
sudo make install
```

Refresh Cockpit (or log out and back in) and open **Tools → Traffic accounting**.
The current Cockpit user must be able to read the vnStat database and run `ip`.
The extension intentionally does not request privilege escalation or modify
system permissions. If history fails to load, check `vnstat --json` as the same
user on the host. Live rates remain available independently of vnStat history.

## Features

- Interface selector: union of present kernel links and historical database
  entries, including interfaces currently absent. Prefers a present `wwan*`
  interface when selecting a default from the available list.
- Live receive/transmit bit rates and a rolling five-minute graph, sampled
  approximately every two seconds using kernel interface byte counters.
- Recorded daily/monthly RX, TX and totals with the actual recorded date.
- Historical stacked RX/TX volume bars for the latest up to 288 five-minute,
  24 hourly, 30 daily, 12 monthly, or 10 yearly records, with a details table.
- Per-interface overview of current rates, latest recorded day and month, and
  all-time recorded total. History refreshes every 30 seconds or on request.
- Light/dark palettes, responsive layout and native SVG graphs.

## How data is collected

`vnstatd` continuously reads the kernel counters and writes its own database,
usually under `/var/lib/vnstat`. The Cockpit page only queries it with
`vnstat --json --limit 288` and does not create its own database. Collection
continues with Cockpit closed. The separate live graph uses
`ip -j -s link show` and byte deltas divided by elapsed sample time. It keeps
only the last five minutes in browser memory. Counter decreases, interface
index changes and long sampling interruptions are gaps, not zero usage.

The live graph uses decimal bit/s; accounting uses decimal bytes (1 GB =
1,000,000,000 bytes). RX means received by the host interface and TX means
transmitted. On a modem WAN this corresponds to download and upload.

## Limitations

- vnStat records interface-level bytes, not provider billing records or
  per-SIM accounting. Modem interface names can change; different names have
  separate histories. Reusing the same interface name may mix usage from
  different SIMs or devices. Counters may miss traffic during outages/resets.
- Traffic on a physical interface, bridge, VLAN and tunnel can overlap; there
  is deliberately no automatically summed system-wide traffic total.
- Historical values are delayed by vnStat's configured database save interval,
  and the newest record may be partial. Summary cards show the latest recorded
  day/month, not necessarily today's date if the interface is offline. Dates
  follow vnStat's own configured accounting timezone and month rotation.
- Missing historical intervals are not fabricated; bars are spaced by record,
  not elapsed time. The table contains exact record labels. History starts when
  accounting starts; prior months cannot be reconstructed from current counters.
- Live sampling is active only while the UI is open; it is not a permanent
  high-resolution archive. The browser may throttle background tabs.
- No modem-to-SIM binding, quota enforcement, network changes, or traffic
  inspection. Interface discovery and accounting do not require ModemManager.
- Tested with simulated Cockpit responses, not a live Cockpit host or installed
  vnStat daemon. Use `make test` for unit tests and optionally install Python
  Playwright/Chromium to run `python3 tests/test_browser.py`.

## Uninstall / upgrade

```sh
sudo make uninstall
```

Only installed UI files are removed. vnStat, its configuration, service and
historical database are left alone. Upgrade with `sudo make install`.
`PREFIX` and `DESTDIR` are supported for packaging.

## References

- https://manpages.debian.org/bookworm/vnstat/vnstat.1.en.html
- https://man.archlinux.org/man/vnstat.conf.5
- https://docs.cockpit-project.org/cockpit-guide/latest/guide/
