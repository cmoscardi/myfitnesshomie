.PHONY: install profile data ui runUI

# One-time setup: your weight, the food database, and the viewer.
install: profile data ui
	@echo
	@echo "Done. Now run: claude"

profile:
	@scripts/setup_profile.sh

data: data/foods.db

data/foods.db:
	scripts/fetch_data.sh

ui: ui/node_modules

ui/node_modules: ui/package.json ui/package-lock.json
	@command -v npm >/dev/null || { echo "npm not found. Install Node.js from https://nodejs.org, then run make install again."; exit 1; }
	cd ui && npm install
	@touch ui/node_modules

# Open the viewer at http://localhost:5180
runUI: ui
	cd ui && npm run dev
