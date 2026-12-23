.DEFAULT_GOAL := help

GO ?= go
NODE ?= node
NPM ?= npm
DOCKER ?= docker
GO_PARALLEL ?= 2
DOCKER_IMAGE ?= harbor:check
COMPOSE_PROJECT ?= harbor-dev
COMPOSE_FILE ?= docker-compose.dev.yml
COMPOSE = $(DOCKER) compose -f $(COMPOSE_FILE) -p $(COMPOSE_PROJECT)

TSC = $(NODE) node_modules/typescript/bin/tsc
TSC_INSTALL := node_modules/.package-lock.json
WEB_SCRIPT := server/web/app.js

ifeq ($(OS),Windows_NT)
EXE := .exe
endif

.PHONY: help run build web-build format format-check test test-race vet backend-check web-check docs-check source-check scripts-test sensitive-check check ci-local ci docker-build docker-smoke docker-up docker-down docker-status docker-logs

help:
	@$(NODE) scripts/check.mjs help

$(TSC_INSTALL): package.json package-lock.json .npmrc
	$(NPM) ci

# Go embeds the compiled script, so every target that compiles Go needs it first.
$(WEB_SCRIPT): server/web/app.ts tsconfig.json $(TSC_INSTALL)
	$(TSC)

web-build: $(WEB_SCRIPT)

run: $(WEB_SCRIPT)
	$(GO) run ./server

build: $(WEB_SCRIPT)
	$(GO) build -p $(GO_PARALLEL) -trimpath -ldflags="-s -w" -o bin/harbor$(EXE) ./server

format:
	$(NODE) scripts/check.mjs format

format-check:
	$(NODE) scripts/check.mjs format-check

test: $(WEB_SCRIPT)
	$(GO) test -p $(GO_PARALLEL) ./...

test-race: $(WEB_SCRIPT)
	$(GO) test -p $(GO_PARALLEL) -race ./...

vet: $(WEB_SCRIPT)
	$(GO) vet -p $(GO_PARALLEL) ./...

backend-check: format-check vet test

web-check: $(TSC_INSTALL)
	$(TSC) --noEmit

docs-check:
	$(NODE) scripts/check.mjs docs

source-check:
	$(NODE) scripts/check.mjs source

scripts-test:
	$(NODE) --test scripts/check.test.mjs scripts/release.test.mjs

sensitive-check:
	$(NODE) scripts/check.mjs sensitive

check: backend-check web-check docs-check source-check scripts-test

ci-local: check build

ci: ci-local test-race docker-smoke

docker-build:
	$(DOCKER) build -t $(DOCKER_IMAGE) .

docker-smoke: docker-build
	$(NODE) scripts/smoke.mjs $(DOCKER_IMAGE) $(DOCKER)

docker-up:
	$(COMPOSE) up -d --build

docker-down:
	$(COMPOSE) down

docker-status:
	$(COMPOSE) ps

docker-logs:
	$(COMPOSE) logs --tail=100
