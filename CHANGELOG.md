# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-14

### Added

- iotty integration through the iotty cloud (OAuth2 sign-in): light switches, outlets and shutters (open, close, stop, position), with polling every minute or slower.
- Scene triggers (switch or outlet changed, shutter movement), scene actions (refresh devices, stop a shutter, move a shutter to a position) and an "iotty devices" dashboard widget.
- Descriptions, manifest texts and documentation in English, French, German and Spanish; a cover image drawn for the integration.

### Removed

- The demo devices, weather provider and example scene entries of the template.

### Changed

- The Gladys integration SDK is already at its latest version (0.16.1).

[Unreleased]: https://github.com/gboulvin/gladys-iotty/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-iotty/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-iotty/releases/tag/v1.1.0
