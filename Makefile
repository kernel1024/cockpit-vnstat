PREFIX ?= /usr/local
DESTDIR ?=
PACKAGE_DIR = $(DESTDIR)$(PREFIX)/share/cockpit/vnstat
UI = manifest.json index.html style.css traffic.js app.js lan.html lan.css lan-data.js lan.js navigation.css aliases.js
.PHONY: all install uninstall test
all:
	@echo 'No build step required. Run make install.'
install:
	install -d -m 0700 "$(DESTDIR)/var/lib/cockpit-vnstat"
	install -d -m 0755 "$(PACKAGE_DIR)"
	install -m 0644 $(addprefix ui/,$(UI)) "$(PACKAGE_DIR)/"
uninstall:
	@set -e; dir="$(PACKAGE_DIR)"; if [ -d "$$dir" ]; then \
		for f in $(UI); do rm -f "$$dir/$$f"; done; \
		rmdir --ignore-fail-on-non-empty "$$dir"; \
	fi
test:
	node --check ui/traffic.js
	node --check ui/app.js
	node --check ui/lan-data.js
	node --check ui/lan.js
	node --check ui/aliases.js
	node --test tests/test_traffic.js tests/test_lan.js tests/test_aliases.js
