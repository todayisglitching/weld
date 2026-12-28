---
layout: home
hero:
  name: Weld
  text: TypeScript for Garry’s Mod
  tagline: Build addons and gamemodes. Ship standalone GLua for client and server.
  actions:
    - theme: brand
      text: Build a first addon
      link: /start
    - theme: alt
      text: Explore Derma
      link: /ui
features:
  - title: Separate realms
    details: Keep server rules out of client files and share types between both builds.
    link: /realms
  - title: Typed messages
    details: Send a bounded snapshot and check purchases on the server.
    link: /network
  - title: Native hooks
    details: Find signatures, realms and engine references for 267 hooks.
    link: /hooks
  - title: Persistent storage
    details: Version SQLite schemas, commit transactions and keep player data across restarts.
    link: /storage
---

## From a command to a working addon

Create a project with `weld new hello-world --sdk`. Replace `src/index.ts` with the example below, build it and run `weld_hello` in the client console.

<<< @/../examples/hello-world/src/index.ts
