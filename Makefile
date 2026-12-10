GO_MODULES := tools/nocomment server
GOLANGCI_VERSION := v2.12.2
GOLANGCI := $(CURDIR)/bin/golangci-lint
LINT_TOOLCHAIN ?= go1.26.2
COMPOSE := docker compose
DEMO_COMPOSE := docker compose -f compose.yaml -f deploy/compose.demo.yaml

.PHONY: tunnel verify build test lint nocomment hooks up demo down logs scan digest dev

verify: build test lint

build:
	@for m in $(GO_MODULES); do (cd $$m && go build ./... && go vet ./...) || exit 1; done
	cd web && pnpm install --frozen-lockfile --silent && pnpm run typecheck && pnpm run build

test:
	@for m in $(GO_MODULES); do (cd $$m && go test -race -count=1 ./...) || exit 1; done
	cd web && pnpm run test

lint: nocomment $(GOLANGCI)
	@for m in $(GO_MODULES); do (cd $$m && GOTOOLCHAIN=$(LINT_TOOLCHAIN) $(GOLANGCI) run --config $(CURDIR)/.golangci.yml ./...) || exit 1; done
	cd web && pnpm run lint

nocomment:
	go run ./tools/nocomment -all

hooks:
	git config core.hooksPath .githooks

up:
	$(COMPOSE) up -d --build --wait
	@echo "radar: http://localhost:$${BUZZRADAR_PORT:-3000}"

tunnel:
	$(COMPOSE) --profile tunnel up -d --build --wait
	@echo "radar is live through the Cloudflare tunnel; point its public hostname at http://web:3000"

demo:
	$(DEMO_COMPOSE) up -d --build --wait
	@echo "demo radar: http://localhost:$${BUZZRADAR_PORT:-3000}"

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f --tail=100

scan:
	$(COMPOSE) exec server buzzradar scan $(RADAR)

digest:
	$(COMPOSE) exec server buzzradar digest

dev:
	@echo "terminal 1: cd server && BUZZRADAR_DEMO=1 go run ./cmd/buzzradar"
	@echo "terminal 2: cd web && pnpm dev"

$(GOLANGCI):
	GOBIN=$(CURDIR)/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_VERSION)
