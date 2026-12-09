# LAN clients / nlbwmon

The LAN clients page is an optional view in cockpit-vnstat. It needs a running
nlbwmon daemon and its `nlbw` client on the Cockpit host. The Arch nlbwmon-git
package can provide these; this extension does not install or configure them.

Install using the usual `make install` target. Open Traffic accounting and
select LAN clients. Enable Cockpit administrative access, because the daemon's
socket may require root. The page runs only read-only queries:

```
nlbw -c json -g family,mac,ip
nlbw -c list
nlbw -c json -g family,mac,ip -t YYYY-MM-DD
```

The client and daemon must use the same socket path; this build expects the
client's configured/default socket. It does not open the database files directly,
commit data, reset counters, change firewall rules or restart any services.

## Dashboard

- Current accounting period, or a retained period selected by its start date.
- Current-period data refreshes every 15 seconds while the page is open.
  Historical periods can be refreshed manually. Updates are limited by the
  daemon's conntrack polling/event processing; these are accumulated volumes,
  not instantaneous bandwidth rates.
- Download, upload, total and recorded-client counts.
- Top-seven donut chart with an Other bucket; switch between total/download/upload.
- Full table with IP addresses, MACs, bytes, share of all recorded traffic, and
  recorded connections; sort by any volume or connections and search MAC/IP.
- Group by MAC to aggregate dual-stack traffic, or by address. Unknown/zero MACs
  are grouped by address instead of treating them as one device.
- No DNS lookups, packet contents, browsing history or external resources.

## Limitations

The data is only as complete as nlbwmon's configured monitored subnets and
conntrack accounting. A MAC or IP is not a guaranteed stable device identity.
Unknown-MAC rows may split a real device; recycled IPs and randomized MACs can
also affect attribution. Connection counts are the daemon's recorded counters,
not the number of currently established sessions. The current period is not
necessarily a calendar month; no daily/weekly sub-periods can be reconstructed
from one accumulated period. Values use decimal bytes, and are not carrier
billing figures. The UI does not add together vnStat and nlbwmon totals.

## Tests

`make test` includes the new JavaScript unit tests. Run
`python3 tests/test_lan_browser.py` for an optional Playwright/Chromium smoke
test with simulated Cockpit responses (no real daemon or traffic data).

The patch is based on the original cockpit-vnstat v0.1.0 source layout.
