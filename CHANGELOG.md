# Changelog

## [0.17.5](https://github.com/heroku/heroku-sdk/compare/sdk-v0.17.4...sdk-v0.17.5) (2026-12-22)


### Dependencies

* bump semver ([#238](https://github.com/heroku/heroku-sdk/issues/238)) ([5ff5ef9](https://github.com/heroku/heroku-sdk/commit/5ff5ef930b431b20842b7066a2d9eac4224c4fe1))

## [0.17.4](https://github.com/heroku/heroku-sdk/compare/sdk-v0.17.3...sdk-v0.17.4) (2026-12-16)


### Features

* add includeAccount option to experimental feature mutations ([#236](https://github.com/heroku/heroku-sdk/issues/236)) ([e201842](https://github.com/heroku/heroku-sdk/commit/e201842bf8c5ba1b068a27a2cc8ab9b4ce33f4fa))

## [0.17.3](https://github.com/heroku/heroku-sdk/compare/sdk-v0.17.2...sdk-v0.17.3) (2026-12-15)


### Features

* add experimental feature resource extensions ([#234](https://github.com/heroku/heroku-sdk/issues/234)) ([39e351f](https://github.com/heroku/heroku-sdk/commit/39e351fee04ebff3a143ec1599bdf89837ade4ed))

## [0.17.2](https://github.com/heroku/heroku-sdk/compare/sdk-v0.17.1...sdk-v0.17.2) (2026-12-10)


### Features

* **buildpacks:** report no-usable-URL position before change ([#232](https://github.com/heroku/heroku-sdk/issues/232)) ([e65c3f8](https://github.com/heroku/heroku-sdk/commit/e65c3f833714b63e17ae574d0808f1ffd7df4492))

## [0.17.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.17.0...sdk-v0.17.1) (2026-12-09)


### Features

* add buildpack resource extensions ([#230](https://github.com/heroku/heroku-sdk/issues/230)) ([18d1b9b](https://github.com/heroku/heroku-sdk/commit/18d1b9bdfecf9d95a132fcc1648c42b3313e1c00))

## [0.17.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.16.1...sdk-v0.17.0) (2026-12-04)


### ⚠ BREAKING CHANGES

* return deleted domains, classify DNS record types, and settle SNI endpoints in domain extensions
* `domain.add` (`createAndWait`), `domain.clear` (`clearCustomDomains`) and `domain.wait` change behavior and types:
    * `domain.add` throws `SniEndpointAmbiguousError`, creating nothing, when the app has more than one SNI endpoint, doesn't use ACM, and neither `sniEndpoint` nor `resolveSniEndpoint` is given. It used to create the domain with no SNI endpoint.
    * `sniEndpoint: null` now means no SNI endpoint and skips listing them. It used to list them and resolve one like an omitted `sniEndpoint`.
    * `sniEndpoint: ''`, or a `resolveSniEndpoint` that returns `''`, now throws `TypeError`, creating nothing. An empty `sniEndpoint` used to be treated as omitted, and an empty resolver result as none.
    * With more than one SNI endpoint, `domain.add` now calls `app.info` first, and creates nothing if it fails. For an ACM app, the domain gets no SNI endpoint and `resolveSniEndpoint` isn't called; it used to be called and its result used.
    * `domain.clear` resolves to `DomainWithDnsRecordType[]` rather than `void`, and throws `DomainsClearError` with the domains already deleted when a later delete fails.
    * `domain.add` resolves to `DomainWithDnsRecordType`, and `domain.wait` to `DomainWithDnsRecordType[]`.

### Features

* return deleted domains, classify DNS record types, and settle SNI endpoints in domain extensions ([7410967](https://github.com/heroku/heroku-sdk/commit/7410967d7a12825f78ad9fc8744b515ab9f162e1))


### Bug Fixes

* pass the ready domain to the domain wait's poller.onStop ([7410967](https://github.com/heroku/heroku-sdk/commit/7410967d7a12825f78ad9fc8744b515ab9f162e1))

## [0.16.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.16.0...sdk-v0.16.1) (2026-12-02)


### Features

* add account key extensions ([#226](https://github.com/heroku/heroku-sdk/issues/226)) ([f2b6c18](https://github.com/heroku/heroku-sdk/commit/f2b6c18978688d9d6c5c66631c80281e89fac933))


### Dependencies

* bump ws from 8.21.0 to 8.23.1 ([#223](https://github.com/heroku/heroku-sdk/issues/223)) ([895e749](https://github.com/heroku/heroku-sdk/commit/895e7498e394fdc9311f5fe6314cc880a7968c86))

## [0.16.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.15.4...sdk-v0.16.0) (2026-11-30)


### ⚠ BREAKING CHANGES

* heroku-fetch 0.5.0 changes defaults and removes options:
    * `platform` and `repositoriesApi` now honor HEROKU_PLATFORM_HOST, then HEROKU_API_URL, and creating them throws if the value isn't the origin of a Heroku or loopback host. With neither set, they still use https://api.heroku.com, and an explicit `baseUrl` still wins.
    * a `timeout` outside 1 to 2147483647 ms, including `0`, now throws where it is set; `0` used to mean 30s. Pass `false` for no timeout, or omit it for the default.
    * the HEROKU_EXEC_URL environment variable must now be the origin of a Heroku or loopback host, or exec calls throw before sending the API key.
    * a `custom` client created without `token` or `twoFactor` no longer reads HEROKU_API_KEY or uses the default 2FA prompt.
    * the `debug` client option is removed. Set DEBUG=heroku:fetch:request to log request headers.
    * RequestOptions.stream is removed. Call stream() to read a response body incrementally.

### Features

* accept a pre-fetched app in app-collaborator extensions ([#220](https://github.com/heroku/heroku-sdk/issues/220)) ([db64666](https://github.com/heroku/heroku-sdk/commit/db64666e7d01061ae963ae3bbdcd80c4905619af))


### Bug Fixes

* validate the HEROKU_EXEC_URL host before sending the API key ([cfa9833](https://github.com/heroku/heroku-sdk/commit/cfa98339db4f595134537cff158bc82705f2b00d))

## [0.15.4](https://github.com/heroku/heroku-sdk/compare/sdk-v0.15.3...sdk-v0.15.4) (2026-11-30)


### Features

* **platform:** add pipeline coupling removal by app ([#215](https://github.com/heroku/heroku-sdk/issues/215)) ([101d21f](https://github.com/heroku/heroku-sdk/commit/101d21f97179a16bce018a93f1add6487fbd9493))

## [0.15.3](https://github.com/heroku/heroku-sdk/compare/sdk-v0.15.2...sdk-v0.15.3) (2026-11-25)


### Features

* add app collaborator extensions ([#214](https://github.com/heroku/heroku-sdk/issues/214)) ([57d160c](https://github.com/heroku/heroku-sdk/commit/57d160ceddd1ea4fe33d30d8a171e97b4c7a3938))

## [0.15.2](https://github.com/heroku/heroku-sdk/compare/sdk-v0.15.1...sdk-v0.15.2) (2026-11-24)


### Features

* add team member invitation helpers ([#212](https://github.com/heroku/heroku-sdk/issues/212)) ([fdba218](https://github.com/heroku/heroku-sdk/commit/fdba21867b0399dd8f37df1cbc48ca5ded0d5311))

## [0.15.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.15.0...sdk-v0.15.1) (2026-11-20)


### Dependencies

* bump @heroku/types to v6.0.0 ([#207](https://github.com/heroku/heroku-sdk/issues/207)) ([3a8e093](https://github.com/heroku/heroku-sdk/commit/3a8e093bacc121f55acb66aa739c2ea8fa72c249))

## [0.15.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.14.1...sdk-v0.15.0) (2026-11-14)


### ⚠ BREAKING CHANGES

* **data:** The data.database extension removes `promote`, `copy`, and `waitForReady`; use `promoteForApp`, `copyForApp`, and `waitForReadyForApp`. `unfollowForApp` changes `origin` from a string to a discriminated union describing config-var or URL origins. Raw PostgreSQL URL confirmation changes from the hostname to the URL pathname/database name, falling back to the hostname when empty. Copy credential lookup and `onCredentialsChecked` now run after `beforeCopy` confirmation; the credential count is unavailable during confirmation, and lookup/callback failures are advisory warnings.

### Features

* **data:** harden PostgreSQL command workflows ([9fc1526](https://github.com/heroku/heroku-sdk/commit/9fc15267cbbfc18a3b9bab03e7e599d7af106a8a))

## [0.14.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.14.0...sdk-v0.14.1) (2026-11-13)


### Features

* add before-hooks to credential destroy/repair extensions ([#201](https://github.com/heroku/heroku-sdk/issues/201)) ([c53c9e4](https://github.com/heroku/heroku-sdk/commit/c53c9e4ed2f87753594a307460ae6abbb13a4a48))

## [0.14.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.13.2...sdk-v0.14.0) (2026-11-12)


### ⚠ BREAKING CHANGES

* **platform:** add SNI endpoint resolvers and pre-upload domain checks ([#197](https://github.com/heroku/heroku-sdk/issues/197))

### Features

* **platform:** add SNI endpoint resolvers and pre-upload domain checks ([#197](https://github.com/heroku/heroku-sdk/issues/197)) ([98ec870](https://github.com/heroku/heroku-sdk/commit/98ec87028233c98b4b5c26f5fec964584b4decf8))


### Bug Fixes

* make Basic auth headers and env reads browser-safe; use heroku-fetch service hosts ([#198](https://github.com/heroku/heroku-sdk/issues/198)) ([7e6c2e0](https://github.com/heroku/heroku-sdk/commit/7e6c2e0a1ecc14bfd86b1b4b16ea03e04da2c71a))

## [0.13.2](https://github.com/heroku/heroku-sdk/compare/sdk-v0.13.1...sdk-v0.13.2) (2026-11-11)


### Features

* **data:** add legacy postgres command extensions ([#190](https://github.com/heroku/heroku-sdk/issues/190)) ([48127f0](https://github.com/heroku/heroku-sdk/commit/48127f097ee69bb3fffcd3a377b1cd5a8047b5ce))

## [0.13.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.13.0...sdk-v0.13.1) (2026-11-11)


### Features

* **data:** add database settings composites for v12 CLI ([#193](https://github.com/heroku/heroku-sdk/issues/193)) ([907817a](https://github.com/heroku/heroku-sdk/commit/907817a5e9d766ffc6e0fd9eeebd1bd0657e9151))

## [0.13.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.12.7...sdk-v0.13.0) (2026-11-11)


### ⚠ BREAKING CHANGES

* add extensions for postgres database credentials ([#192](https://github.com/heroku/heroku-sdk/issues/192))

### Features

* add extensions for postgres database credentials ([#192](https://github.com/heroku/heroku-sdk/issues/192)) ([53887df](https://github.com/heroku/heroku-sdk/commit/53887df7de361b30a31f73dba01e538c7ff8a311))

## [0.12.7](https://github.com/heroku/heroku-sdk/compare/sdk-v0.12.6...sdk-v0.12.7) (2026-11-09)


### Dependencies

* bump @heroku/heroku-fetch from 0.2.3 to 0.2.4 ([#188](https://github.com/heroku/heroku-sdk/issues/188)) ([6ec4ffc](https://github.com/heroku/heroku-sdk/commit/6ec4ffcd720c99534ef0f5704ed384ae9953533d))

## [0.12.6](https://github.com/heroku/heroku-sdk/compare/sdk-v0.12.5...sdk-v0.12.6) (2026-11-07)


### Features

* **data:** add link and connection pooling composites for v12 CLI ([#184](https://github.com/heroku/heroku-sdk/issues/184)) ([d89018c](https://github.com/heroku/heroku-sdk/commit/d89018cf6451973a84d12c206ea5d5f892b16e63))

## [0.12.5](https://github.com/heroku/heroku-sdk/compare/sdk-v0.12.4...sdk-v0.12.5) (2026-11-06)


### Features

* add data maintenance extensions ([#185](https://github.com/heroku/heroku-sdk/issues/185)) ([73c860c](https://github.com/heroku/heroku-sdk/commit/73c860c05408713bdb96fe2b7160ab71562bd69e))

## [0.12.4](https://github.com/heroku/heroku-sdk/compare/sdk-v0.12.3...sdk-v0.12.4) (2026-11-05)


### Features

* **data:** add postgres lifecycle, migration, and pool extensions for v12 CLI ([#182](https://github.com/heroku/heroku-sdk/issues/182)) ([9d58c73](https://github.com/heroku/heroku-sdk/commit/9d58c73a69dae872f5b8819df9a4ad858a556bba))
* **data:** add resolution-internal postgres settings, destroy, and attachment extensions ([#179](https://github.com/heroku/heroku-sdk/issues/179)) ([09f84d1](https://github.com/heroku/heroku-sdk/commit/09f84d1b058980d50f8f608e2ead3ced05eff04d))


### Bug Fixes

* catch NotFoundError in createAttachment ([#180](https://github.com/heroku/heroku-sdk/issues/180)) ([91fb549](https://github.com/heroku/heroku-sdk/commit/91fb549ebbc589aafeb2e82d9e1f6266ad8d782c))

## [0.12.3](https://github.com/heroku/heroku-sdk/compare/sdk-v0.12.2...sdk-v0.12.3) (2026-11-03)


### Features

* add postgres database extensions ([#171](https://github.com/heroku/heroku-sdk/issues/171)) ([092ebe8](https://github.com/heroku/heroku-sdk/commit/092ebe8b78751b2b4265eb029d8dadc61711a007))

## [0.12.2](https://github.com/heroku/heroku-sdk/compare/sdk-v0.12.1...sdk-v0.12.2) (2026-10-29)


### Features

* add team membership and app favorite extensions ([#172](https://github.com/heroku/heroku-sdk/issues/172)) ([bb4ee2f](https://github.com/heroku/heroku-sdk/commit/bb4ee2f7280f8e27286f140e2f01b17c7f715798))

## [0.12.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.12.0...sdk-v0.12.1) (2026-10-27)


### Features

* add database credential extensions ([#167](https://github.com/heroku/heroku-sdk/issues/167)) ([38cf0eb](https://github.com/heroku/heroku-sdk/commit/38cf0eb74faa5b4d0a3d3bf7db5ba02d486e5f61))


### Dependencies

* bump undici from 8.11.2 to 8.12.3 ([#168](https://github.com/heroku/heroku-sdk/issues/168)) ([acae189](https://github.com/heroku/heroku-sdk/commit/acae1897c7c7c44009a16259bc72764742d3f6ea))

## [0.12.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.11.2...sdk-v0.12.0) (2026-10-23)


### ⚠ BREAKING CHANGES

* default @heroku/sdk User-Agent + thread resolved options into bare client sites (requires Node >=22) ([#165](https://github.com/heroku/heroku-sdk/issues/165))

### Features

* default @heroku/sdk User-Agent + thread resolved options into bare client sites (requires Node &gt;=22) ([#165](https://github.com/heroku/heroku-sdk/issues/165)) ([aa2f97a](https://github.com/heroku/heroku-sdk/commit/aa2f97a7a432fbcda3926530abb861610c81ff1e))

## [0.11.2](https://github.com/heroku/heroku-sdk/compare/sdk-v0.11.1...sdk-v0.11.2) (2026-10-21)


### Features

* add delinquency-aware account and team getters ([#163](https://github.com/heroku/heroku-sdk/issues/163)) ([ede5e3a](https://github.com/heroku/heroku-sdk/commit/ede5e3a05997efffc9e3e7e722b34411c17299f1))


### Bug Fixes

* apply caller cancellation to all extension requests ([#161](https://github.com/heroku/heroku-sdk/issues/161)) ([686e165](https://github.com/heroku/heroku-sdk/commit/686e1650b36c3fdaadf26a6e813043c210d97c62))

## [0.11.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.11.0...sdk-v0.11.1) (2026-10-20)


### Features

* export postgres util functions ([#159](https://github.com/heroku/heroku-sdk/issues/159)) ([c253a81](https://github.com/heroku/heroku-sdk/commit/c253a81b93d00268bf5023de4132356d09c1e646))
* fall back to database resolution by config var on not found error ([#158](https://github.com/heroku/heroku-sdk/issues/158)) ([8bc5ee2](https://github.com/heroku/heroku-sdk/commit/8bc5ee29109679bebb66f95214a3c6fb9be7c2ff))

## [0.11.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.10.0...sdk-v0.11.0) (2026-10-19)


### ⚠ BREAKING CHANGES

* adopt heroku-fetch 0.2.0 (remove netrc auth fallback) + auth docs ([#155](https://github.com/heroku/heroku-sdk/issues/155))

### Features

* adopt heroku-fetch 0.2.0 (remove netrc auth fallback) + auth docs ([#155](https://github.com/heroku/heroku-sdk/issues/155)) ([8924291](https://github.com/heroku/heroku-sdk/commit/892429193bf50acad1ced49dd71dd07ae76f2d32))


### Dependencies

* bump @heroku/types from 5.0.0 to 5.4.0 ([#157](https://github.com/heroku/heroku-sdk/issues/157)) ([3ac7668](https://github.com/heroku/heroku-sdk/commit/3ac7668139a6966b81491341b97eef9203f6d764))

## [0.10.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.9.0...sdk-v0.10.0) (2026-10-16)


### ⚠ BREAKING CHANGES

* name the app's databases when Postgres resolution fails ([#153](https://github.com/heroku/heroku-sdk/issues/153))

### Bug Fixes

* name the app's databases when Postgres resolution fails ([#153](https://github.com/heroku/heroku-sdk/issues/153)) ([d03efd9](https://github.com/heroku/heroku-sdk/commit/d03efd9af7ae9b575eeed1bc707b83f321fb5009))


### Dependencies

* bump @heroku/heroku-fetch from 0.1.4 to 0.1.6 ([#146](https://github.com/heroku/heroku-sdk/issues/146)) ([f600433](https://github.com/heroku/heroku-sdk/commit/f600433e2d2c5a4ce6eff1c79fc36ad93f7b04da))

## [0.9.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.8.1...sdk-v0.9.0) (2026-10-09)


### ⚠ BREAKING CHANGES

* combine backup and restore helpers under transfer ([#151](https://github.com/heroku/heroku-sdk/issues/151))

### Code Refactoring

* combine backup and restore helpers under transfer ([#151](https://github.com/heroku/heroku-sdk/issues/151)) ([6129a61](https://github.com/heroku/heroku-sdk/commit/6129a615518a26c4a652d169962f58456736818c))

## [0.8.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.8.0...sdk-v0.8.1) (2026-10-08)


### Bug Fixes

* update database resolution in transfer schedule extensions ([#149](https://github.com/heroku/heroku-sdk/issues/149)) ([1c2cfa1](https://github.com/heroku/heroku-sdk/commit/1c2cfa11b415ee392f600879053d8ae8a7e66500))

## [0.8.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.7.1...sdk-v0.8.0) (2026-10-07)


### ⚠ BREAKING CHANGES

* align add-on, attachment, and database resolvers ([#141](https://github.com/heroku/heroku-sdk/issues/141))

### Features

* align add-on, attachment, and database resolvers ([#141](https://github.com/heroku/heroku-sdk/issues/141)) ([b90e454](https://github.com/heroku/heroku-sdk/commit/b90e45470add75c70f430a75fd5487df9a00943a))

## [0.7.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.7.0...sdk-v0.7.1) (2026-10-01)


### Dependencies

* bump undici from 6.28.0 to 6.29.0 ([#137](https://github.com/heroku/heroku-sdk/issues/137)) ([590d263](https://github.com/heroku/heroku-sdk/commit/590d2633faadb6fff22ede35e7117a6112cec4d7))
* consolidated dependency bumps ([#140](https://github.com/heroku/heroku-sdk/issues/140)) ([52eec89](https://github.com/heroku/heroku-sdk/commit/52eec893fb44937de60bd452a98300bd8301aa15))

## [0.7.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.6.4...sdk-v0.7.0) (2026-09-25)


### ⚠ BREAKING CHANGES

* add backup, restore, transferSchedule, and waitForTransfer extensions ([#133](https://github.com/heroku/heroku-sdk/issues/133))

### Features

* add backup, restore, transferSchedule, and waitForTransfer extensions ([#133](https://github.com/heroku/heroku-sdk/issues/133)) ([1744254](https://github.com/heroku/heroku-sdk/commit/174425400f7cb5a6f9864f63db0c54254e8fdf29))

## [0.6.4](https://github.com/heroku/heroku-sdk/compare/sdk-v0.6.3...sdk-v0.6.4) (2026-09-24)


### Features

* move ps-topic dyno orchestration into @heroku/sdk (W-23388930) ([#132](https://github.com/heroku/heroku-sdk/issues/132)) ([bffa976](https://github.com/heroku/heroku-sdk/commit/bffa97657ef83927f5164acd70395d4db6a7f876))

## [0.6.3](https://github.com/heroku/heroku-sdk/compare/sdk-v0.6.2...sdk-v0.6.3) (2026-09-17)


### Dependencies

* update @heroku/types ([#130](https://github.com/heroku/heroku-sdk/issues/130)) ([63a7526](https://github.com/heroku/heroku-sdk/commit/63a752654be87b5e137329311245b9b0e52c9167))

## [0.6.2](https://github.com/heroku/heroku-sdk/compare/sdk-v0.6.1...sdk-v0.6.2) (2026-09-09)


### Features

* add notifications service ([#118](https://github.com/heroku/heroku-sdk/issues/118)) ([8784f53](https://github.com/heroku/heroku-sdk/commit/8784f53cbd4693d4e00cde16c0a4a5abdf99a244))

## [0.6.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.6.0...sdk-v0.6.1) (2026-09-01)


### Features

* add review apps to the SDK ([#117](https://github.com/heroku/heroku-sdk/issues/117)) ([7992e6d](https://github.com/heroku/heroku-sdk/commit/7992e6ddd3e78c906570f564c504092b4f93a511))

## [0.6.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.5.7...sdk-v0.6.0) (2026-08-21)


### ⚠ BREAKING CHANGES

* add vpnConnection wait-for-active extension ([#112](https://github.com/heroku/heroku-sdk/issues/112))

### Features

* add dashboard backend service ([#114](https://github.com/heroku/heroku-sdk/issues/114)) ([38e7732](https://github.com/heroku/heroku-sdk/commit/38e77329d0619ab7808f0309e0a8284b86c32fbd))
* add platform.space.waitForAllocated SDK extension ([#113](https://github.com/heroku/heroku-sdk/issues/113)) ([4836ffb](https://github.com/heroku/heroku-sdk/commit/4836ffb314eb4aaffce04c829be12a697f527af0))
* add repositories service ([#110](https://github.com/heroku/heroku-sdk/issues/110)) ([a5a24fe](https://github.com/heroku/heroku-sdk/commit/a5a24fec41522b844f762ccea32ae01e9fcc2d35))
* add vpnConnection wait-for-active extension ([#112](https://github.com/heroku/heroku-sdk/issues/112)) ([ed3e589](https://github.com/heroku/heroku-sdk/commit/ed3e589c45b6abd4618d1e49e78da5b187ae6d4f))

## [0.5.7](https://github.com/heroku/heroku-sdk/compare/sdk-v0.5.6...sdk-v0.5.7) (2026-08-13)


### Features

* add platform.app.diff ([#109](https://github.com/heroku/heroku-sdk/issues/109)) ([d16747d](https://github.com/heroku/heroku-sdk/commit/d16747d80b95493c69d9a7154e492a797a23e526))
* default platform client Accept to version=3.sdk ([#107](https://github.com/heroku/heroku-sdk/issues/107)) ([03015b4](https://github.com/heroku/heroku-sdk/commit/03015b4f83ac7b400f9f67f8559fc65e9206e181))

## [0.5.6](https://github.com/heroku/heroku-sdk/compare/sdk-v0.5.5...sdk-v0.5.6) (2026-08-10)


### Features

* add platform.app.transfer and createAndSetup ([#104](https://github.com/heroku/heroku-sdk/issues/104)) ([141a275](https://github.com/heroku/heroku-sdk/commit/141a2756fb9ac7509e447f2ba308e5e9f835b2cc))

## [0.5.5](https://github.com/heroku/heroku-sdk/compare/sdk-v0.5.4...sdk-v0.5.5) (2026-08-07)


### Features

* add describeAttachment resolver returning context-scoped web_url ([#93](https://github.com/heroku/heroku-sdk/issues/93)) ([9c803e2](https://github.com/heroku/heroku-sdk/commit/9c803e208caa16d326637473c7959eee6bd0e155))
* add metrics service surface ([#92](https://github.com/heroku/heroku-sdk/issues/92)) ([7a4bcd8](https://github.com/heroku/heroku-sdk/commit/7a4bcd854dffbeb594c361ea8dabfa4c331fe496))
* add poller option to waitForReady, createAndWait, and createAndAssociate ([#96](https://github.com/heroku/heroku-sdk/issues/96)) ([6785d04](https://github.com/heroku/heroku-sdk/commit/6785d04b470b2ccdac6a419f031c6cf0f212e848))
* classify add-on plan pricing so consumers never mislabel $0 plans ([#94](https://github.com/heroku/heroku-sdk/issues/94)) ([1149d8d](https://github.com/heroku/heroku-sdk/commit/1149d8dd0fb680452202b981db133416d2fddf87))

## [0.5.4](https://github.com/heroku/heroku-sdk/compare/sdk-v0.5.3...sdk-v0.5.4) (2026-08-04)


### Bug Fixes

* **log-session:** honor abort during a parked read and close the socket ([#87](https://github.com/heroku/heroku-sdk/issues/87)) ([e1659d9](https://github.com/heroku/heroku-sdk/commit/e1659d9e2ae581040d96efb063bde36619c398e3))


### Dependencies

* bump @heroku/heroku-fetch from 0.1.1-beta.0 to 0.1.3 ([#75](https://github.com/heroku/heroku-sdk/issues/75)) ([85b2da3](https://github.com/heroku/heroku-sdk/commit/85b2da3a5ad785c45d9d51fcf2fd9f7fa66f4c51))
* bump undici from 6.27.0 to 6.28.0 ([#86](https://github.com/heroku/heroku-sdk/issues/86)) ([b3516f3](https://github.com/heroku/heroku-sdk/commit/b3516f3e6cca22a03d1f381ef9fff7c723b7f5d7))

## [0.5.3](https://github.com/heroku/heroku-sdk/compare/sdk-v0.5.2...sdk-v0.5.3) (2026-08-04)


### Features

* add onProgress callback to removeProcessTypes container extension ([#85](https://github.com/heroku/heroku-sdk/issues/85)) ([36c849d](https://github.com/heroku/heroku-sdk/commit/36c849dba08db4190019109618bb15a818ac1147))

## [0.5.2](https://github.com/heroku/heroku-sdk/compare/sdk-v0.5.1...sdk-v0.5.2) (2026-08-03)


### Features

* add certs SDK extensions (waitForACMCertificates + sniEndpoint.createAndAssociate) ([#73](https://github.com/heroku/heroku-sdk/issues/73)) ([c4ed431](https://github.com/heroku/heroku-sdk/commit/c4ed4312ade44c217f9d8c9e655e588473a96852))
* add container extensions ([#83](https://github.com/heroku/heroku-sdk/issues/83)) ([de9993d](https://github.com/heroku/heroku-sdk/commit/de9993dd90a7717db56ccfd2faddda3f4d0a0bb2))
* add platform.testRun.waitForState extension (W-23374354) ([#82](https://github.com/heroku/heroku-sdk/issues/82)) ([bfe6a85](https://github.com/heroku/heroku-sdk/commit/bfe6a85dd0d21e72c4d2c306b9b03b6279b1bd71))
* add redis SDK extensions (resolveByApp + waitForReady) ([#81](https://github.com/heroku/heroku-sdk/issues/81)) ([7caff28](https://github.com/heroku/heroku-sdk/commit/7caff2882af34bff45d1c3bf3914cfad5994fac6))
* add telemetry drains extension ([#78](https://github.com/heroku/heroku-sdk/issues/78)) ([934615c](https://github.com/heroku/heroku-sdk/commit/934615c95ebbe7520ca9361108e1afd7a886c868))
* **add-on:** add destroyAndWait and waitForProvisioning extensions ([#72](https://github.com/heroku/heroku-sdk/issues/72)) ([92932d8](https://github.com/heroku/heroku-sdk/commit/92932d816440d24363cb106d0829f80fee88d9a4))
* **dyno:** add runDyno helper; fix log-session SSE parsing for Fir ([#77](https://github.com/heroku/heroku-sdk/issues/77)) ([26993a4](https://github.com/heroku/heroku-sdk/commit/26993a4607f1eabc01a974e63ac4b263ba28b354))


### Bug Fixes

* **ci:** pass PR title via env var in pr-title-check workflow ([#70](https://github.com/heroku/heroku-sdk/issues/70)) ([9cb5e3e](https://github.com/heroku/heroku-sdk/commit/9cb5e3e3f1a3cbc7850eb32c253510a4804cd9fb))


### Dependencies

* bump @heroku/types from 3.0.0-beta.0 to 4.0.0 ([#76](https://github.com/heroku/heroku-sdk/issues/76)) ([350a12d](https://github.com/heroku/heroku-sdk/commit/350a12de5d8a639e099d495fee087c03f1a587dc))
* bump @heroku/types from 4.0.0 to 4.0.1 ([#80](https://github.com/heroku/heroku-sdk/issues/80)) ([9485eca](https://github.com/heroku/heroku-sdk/commit/9485ecaf56486f0dd71cc96b89696fe13f80125c))

## [0.5.1](https://github.com/heroku/heroku-sdk/compare/sdk-v0.5.0...sdk-v0.5.1) (2026-07-16)


### Features

* add domains extensions ([#68](https://github.com/heroku/heroku-sdk/issues/68)) ([6018626](https://github.com/heroku/heroku-sdk/commit/60186264a539893c55be9c537d74423cc74b2854))

## [0.5.0](https://github.com/heroku/heroku-sdk/compare/sdk-v0.4.3...sdk-v0.5.0) (2026-07-14)


### ⚠ BREAKING CHANGES

* cleans-up exports ([#26](https://github.com/heroku/heroku-sdk/issues/26))

### Features

* add dyno composition (list/scale/restart) ([1da9fdf](https://github.com/heroku/heroku-sdk/commit/1da9fdf1da81649d427626f21b20b30760ebfa95))
* add dyno composition (list/scale/restart) ([59039da](https://github.com/heroku/heroku-sdk/commit/59039da157a9b9f4ae84b26c2483ff72182c8853))
* add promotePipeline composition ([#5](https://github.com/heroku/heroku-sdk/issues/5)) ([8923ded](https://github.com/heroku/heroku-sdk/commit/8923dedf90cce960b7c820703b67c03c45bc4aa4))
* **add-on:** listPlansForAddon and priceForPlan helpers ([#40](https://github.com/heroku/heroku-sdk/issues/40)) ([ea41870](https://github.com/heroku/heroku-sdk/commit/ea41870c186fdc8dc0affc12e8b4a6a94d2240da))
* addon resource improvements + per-call header overrides ([#23](https://github.com/heroku/heroku-sdk/issues/23)) ([d21fbf7](https://github.com/heroku/heroku-sdk/commit/d21fbf746da71d9400a758faad3cbacb6894aba7))
* adds app info resource ([#47](https://github.com/heroku/heroku-sdk/issues/47)) ([f6b0ee4](https://github.com/heroku/heroku-sdk/commit/f6b0ee404c3b9bc5c0cf5a445c0de72431e1e611))
* auto-pagination to dispatcher GET array responses ([#44](https://github.com/heroku/heroku-sdk/issues/44)) ([bb5d75d](https://github.com/heroku/heroku-sdk/commit/bb5d75da1c41ecf52a903e1c8e41d26a15151fba))
* **client:** add withOptions to set sticky signal/headers/timeout ([#34](https://github.com/heroku/heroku-sdk/issues/34)) ([be2b097](https://github.com/heroku/heroku-sdk/commit/be2b09708f210f7780f28b80a56343453173e82a))
* **compositions:** add listPipelineApps ([#17](https://github.com/heroku/heroku-sdk/issues/17)) ([34fe268](https://github.com/heroku/heroku-sdk/commit/34fe268d74bfabad2dcbc62278ac70a624154420))
* **compositions:** add maintenance mode functions to app resource ([#10](https://github.com/heroku/heroku-sdk/issues/10)) ([9533e6d](https://github.com/heroku/heroku-sdk/commit/9533e6d7dce128f152621c76807559d09a2b2c98))
* **compositions:** add pg resource for legacy Postgres add-ons ([#9](https://github.com/heroku/heroku-sdk/issues/9)) ([6a333b9](https://github.com/heroku/heroku-sdk/commit/6a333b920ea80ebda1c4f8a6df166b822f84d868))
* **compositions:** expand add-on resolution and pg helpers ([157713e](https://github.com/heroku/heroku-sdk/commit/157713ea0ea6250f941297cfc75fc8ea3411a1e5))
* **compositions:** stream release-command output during promotePipeline ([#15](https://github.com/heroku/heroku-sdk/issues/15)) ([1c6c155](https://github.com/heroku/heroku-sdk/commit/1c6c15552856c6bdcb6f634884d2fba5c88a49c3))
* **core:** instrument dispatcher and client with debug ([#11](https://github.com/heroku/heroku-sdk/issues/11)) ([4af40e6](https://github.com/heroku/heroku-sdk/commit/4af40e64f30c593f671888ed7115ad000720acb1))
* **dyno:** add waitForInfo helper + fix exports for folder resources ([#49](https://github.com/heroku/heroku-sdk/issues/49)) ([2c5a545](https://github.com/heroku/heroku-sdk/commit/2c5a545abe8b433fd086fe65e9bf1bb18303f70f))
* **log-session:** add parseHerokuLogLine for runtime event parsing ([#43](https://github.com/heroku/heroku-sdk/issues/43)) ([95fddd4](https://github.com/heroku/heroku-sdk/commit/95fddd4412d6288fb59f607f417abae3aeb8b972))
* **log-session:** recreate streamLogs on transport errors ([#46](https://github.com/heroku/heroku-sdk/issues/46)) ([6399a52](https://github.com/heroku/heroku-sdk/commit/6399a5262e2122eec06ec33df049ed4181159552))
* migrate pg adapters ([#38](https://github.com/heroku/heroku-sdk/issues/38)) ([5272cd2](https://github.com/heroku/heroku-sdk/commit/5272cd22ced4ece97c39a02ccc2d236e269f6b96))
* new add-on composition helpers ([#16](https://github.com/heroku/heroku-sdk/issues/16)) ([86cfd49](https://github.com/heroku/heroku-sdk/commit/86cfd496eb33066d2ee05834460c1ee0ea2604fa))
* package subpath exports ([#54](https://github.com/heroku/heroku-sdk/issues/54)) ([655fa84](https://github.com/heroku/heroku-sdk/commit/655fa8484620b1c4831df6611e1037848fc07bdf))
* ps process tier support ([#37](https://github.com/heroku/heroku-sdk/issues/37)) ([c582a10](https://github.com/heroku/heroku-sdk/commit/c582a10197a9dc93cdd56ecb7a5bc3176ccf4e22))
* ps scale shield support ([#35](https://github.com/heroku/heroku-sdk/issues/35)) ([4d52a7d](https://github.com/heroku/heroku-sdk/commit/4d52a7d6a74ae10262092453e5254d9d9d00a499))
* resource extensions (HerokuSDK + extendResource) ([#18](https://github.com/heroku/heroku-sdk/issues/18)) ([339f043](https://github.com/heroku/heroku-sdk/commit/339f043a0e3b084d07051c43631272fc715b4a1a))
* **resources:** add createAndWait orchestration to add-on resource ([#27](https://github.com/heroku/heroku-sdk/issues/27)) ([efce1d4](https://github.com/heroku/heroku-sdk/commit/efce1d4fffd1be97127f4fe78bc65b1e22d6d0de))
* **resources:** add streamLogs to logSession resource ([#28](https://github.com/heroku/heroku-sdk/issues/28)) ([19e7998](https://github.com/heroku/heroku-sdk/commit/19e799844a066c17b32a137840ce4630f18215d2))
* **resources:** withSearchParams, pipeline resolution, debug coverage ([#25](https://github.com/heroku/heroku-sdk/issues/25)) ([89cfddd](https://github.com/heroku/heroku-sdk/commit/89cfdddbd92ac7e0c4e6720ae477af7fc7876d0c))
* **services:** add createDataClient factory ([f78d9d4](https://github.com/heroku/heroku-sdk/commit/f78d9d4c4c165aa127dfd3629ee78e07b5b3b1ee))
* **services:** add createPlatformClient factory ([a0ccf42](https://github.com/heroku/heroku-sdk/commit/a0ccf42c0588d0a18f7a90cf3fe571e2f605c5f8))
* update package exports ([#50](https://github.com/heroku/heroku-sdk/issues/50)) ([28a93bf](https://github.com/heroku/heroku-sdk/commit/28a93bfe128d25b6e61cef8af4d7685698e03204))


### Bug Fixes

* build failure due to upstream type changes ([#33](https://github.com/heroku/heroku-sdk/issues/33)) ([4a13a9f](https://github.com/heroku/heroku-sdk/commit/4a13a9fe2ee7e2a1a6d94b548926366bd95bd6a3))
* **core:** preserve extensions after withOptions/withHeaders ([#41](https://github.com/heroku/heroku-sdk/issues/41)) ([012bcc8](https://github.com/heroku/heroku-sdk/commit/012bcc89c5a2ab7c7b2ad67918dae7378bbecc10))
* postgres list behavior ([#55](https://github.com/heroku/heroku-sdk/issues/55)) ([7cfe8a8](https://github.com/heroku/heroku-sdk/commit/7cfe8a8aa29f362737c2fd2e67a11e77b2b40bac))


### Dependencies

* bump actions/create-github-app-token from 2 to 3 ([ecdaa79](https://github.com/heroku/heroku-sdk/commit/ecdaa798b0910cafbf78963217de855f9e52594e))
* bump the dev-patch-minor-dependencies group across 1 directory with 2 updates ([8bee963](https://github.com/heroku/heroku-sdk/commit/8bee9630ae088f4818dacb5e73cbba1bad63659e))
* bump the dev-patch-minor-dependencies group across 1 directory with 4 updates ([#45](https://github.com/heroku/heroku-sdk/issues/45)) ([5135fc8](https://github.com/heroku/heroku-sdk/commit/5135fc8ed4e88d4b8c01c6bf02285f319f07dad7))
* bump undici from 6.25.0 to 6.27.0 ([#62](https://github.com/heroku/heroku-sdk/issues/62)) ([de0d140](https://github.com/heroku/heroku-sdk/commit/de0d140c497b7c4ab76a71a77c6e3d0ab50a5e11))
* bump ws from 8.20.1 to 8.21.0 ([#64](https://github.com/heroku/heroku-sdk/issues/64)) ([b7fa978](https://github.com/heroku/heroku-sdk/commit/b7fa978f519cfbb655b190d8287801f9f3fd6ca8))


### Code Refactoring

* **compositions:** migrate promotePipeline to createPlatformClient ([408d681](https://github.com/heroku/heroku-sdk/commit/408d681bc1d5080bea1ca4de52f0b91494d091e3))
* **core:** add generic createClient engine ([9c38a88](https://github.com/heroku/heroku-sdk/commit/9c38a881251ee319597475610d2702f325df7fd2))
* **core:** drop createHerokuClient ([64ff1ef](https://github.com/heroku/heroku-sdk/commit/64ff1ef4b0bac322a06087ff43491187ef1ee87a))
* drop listDynos from dyno composition ([b445516](https://github.com/heroku/heroku-sdk/commit/b44551685d27a4e6d73454996db371d5d804b933))
* **index:** drop HerokuClient root export ([7eb1838](https://github.com/heroku/heroku-sdk/commit/7eb18383f302be32a2fc02111420713d61b92075))
* **platform:** folder-per-resource layout, split add-on.ts ([#36](https://github.com/heroku/heroku-sdk/issues/36)) ([cede5b7](https://github.com/heroku/heroku-sdk/commit/cede5b7936d296a2efb7741b2d2d4f056c9b356f))


### Miscellaneous Chores

* cleans-up exports ([#26](https://github.com/heroku/heroku-sdk/issues/26)) ([20dbe31](https://github.com/heroku/heroku-sdk/commit/20dbe314ea00d057b26b329f5b47736f26821503))

## 0.3.0

### Breaking changes

- Removed the `./compositions/*` subpath export and the `src/compositions/`
  directory entirely.

### Migration

- `compositions/add-on` (`upgrade`) → `resources/platform/add-on` (`upgrade`)
  or `sdk.platform.addOn.upgrade` with `addOnExtensions`.
- `compositions/app` (`enableMaintenanceMode`, `disableMaintenanceMode`) →
  `resources/platform/app` (`enableMaintenance`, `disableMaintenance`) or
  `sdk.platform.app.{enableMaintenance,disableMaintenance}` with
  `appExtensions`.
- `compositions/dyno` (`scaleDynos`, `restartDynos`) →
  `resources/platform/dyno` (`scaleDynos`, `restartDynos`) or
  `sdk.platform.dyno.{scale,restart}` with `dynoExtensions`.
- `compositions/pipeline` (`promotePipeline`) →
  `resources/platform/pipeline-promotion` (`promotePipeline`) or
  `sdk.platform.pipelinePromotion.promote` with
  `pipelinePromotionExtensions`.
- `compositions/pg`:
  - `describePgDatabase` → `resources/data/database` (`describe`) or
    `sdk.data.database.describe` with `databaseExtensions`.
  - `listPgCredentials` → `resources/data/postgres-database`
    (`listCredentials`) or `sdk.data.postgresDatabase.listCredentials` with
    `postgresDatabaseExtensions`.
  - `describePgMaintenance` → `resources/data/maintenance` (`info`) or
    `sdk.data.maintenance.info` with `maintenanceExtensions`.
  - `runPgUpgrade`, `preparePgUpgrade` → `resources/data/database`
    (`runUpgrade`, `prepareUpgrade`) or
    `sdk.data.database.{runUpgrade,prepareUpgrade}` with
    `databaseExtensions`.
  - `listPgTransfers` → upstream `sdk.data.transfer.listByApp` route
    (no extension required).

## 0.2.0

### Breaking changes

- Removed `createHerokuClient` and the `HerokuClient` type from the root export. Consumers now import per-service factories from subpaths.
- The root `@heroku/sdk` entry now exports only `HerokuApiClientOptions`.

### Added

- `@heroku/sdk/platform` — `createPlatformClient(options)` and the `PlatformClient` type for the Heroku Platform API.
- `@heroku/sdk/data` — `createDataClient(options)` and the `DataClient` type for the Heroku Data API.

### Migration

```diff
- import { createHerokuClient } from '@heroku/sdk'
+ import { createPlatformClient } from '@heroku/sdk/platform'

- const heroku = createHerokuClient({ token: '...' })
+ const heroku = createPlatformClient({ token: '...' })
```
