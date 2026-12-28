# Ember Pass

**[Play Ember Pass](https://ember-pass.onrender.com/)** · [Challenge a friend](https://ember-pass.onrender.com/#online)

Win a duel on the bridge, command an army across four lanes and take six keeps. Play solo, see how long you survive in Last Stand or challenge a friend in a private real-time match.

The updated campaign map shows your next objective, captures, stars and upgrades. Online matches cycle through six battlefields, from the snow at Icewatch to the firelit Ash Citadel. Scenery changes between rounds without changing troop abilities or the layout of the four lanes.

## Siege and conquest

Icewatch opens the road to Starfell, where the Ice Warden guards a bonus of 25 starting power. Briar Glen opens Oakheart, which grants one extra starting supply. Taking Ember Pass and Icewatch also opens Oakheart. Both bonuses apply to subsequent campaign battles. Capture all five before challenging the Ash Warden. At half health a Warden begins casting. Defeat him within 3.5 seconds to interrupt the attack.

Three victories unlock the Mage and Ram. Four unlock the Catapult. A ram deals two gate damage. Protect your catapult while its boulders break up enemy formations. Both cost six supply. All eight units are ready immediately in Last Stand and online.

Press **E** to cycle powers and **X** to spend a full charge. Meteor hits one lane for 105. Volley deals 60 in the chosen lane and each adjacent lane. Reinforce summons a free Knight and Archer together. Choose a lane with a clear gate.

From the map, press **A** to choose an army, then **C** to change its appearance. Silverwing, Royal guard and Phoenix unlock at one, three and six keeps. Styles are cosmetic and stay out of online matches.

## Local co-op

Press **C** on the campaign map to play Last Stand together on one keyboard. Player one uses the normal controls and handles powers, upgrades and menus. Player two changes lane with **W/S**, picks a troop with **A/D** and deploys with **G**. Both players share supply. Player two can deploy immediately when the gate and supply allow. Only player one queues orders. Solo and co-op records are separate.

## Play with a friend

1. Open the running game in your browser and select **Online 1v1** on the title screen or campaign map.
2. Choose **Create room**, then **Copy invite**. Send the link to one friend. They can also choose **Join by code** on the same game site and enter your six-character code.
3. Pick your armies and press **Ready**. After a three-second countdown, both players command from the left. Your opponent appears in red.
4. Deal six gate damage, or lead when the 100-second timer runs out. A tie goes to sudden death. After one minute of overtime, an unbroken tie ends in a draw.
5. Choose **Rematch** to keep the series score. You can change armies between rounds.

Each player starts with seven supply, six gate points and all troop types. Campaign purchases stay out of online battles. The Frost Guard gain health, the Sun Court gain damage and the Thorn Kin gain supply. Send a guard and an archer to the same lane in either order. The guard takes the lead while the archer fires over the formation.

## Host this game

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2FMtar786%2FEmberPass)

The host does this once. Sign into Render, review the single free web service in `render.yaml` and approve the deployment. When the service is live, open the HTTPS address Render assigns. Share **that address** with players, or use **Copy invite** to send people straight into a room. Players need only a browser.

The server serves the game and handles WebSocket matches on the same port. Run a single instance. Rooms live in memory, so restarting or redeploying ends active matches. The [free plan](https://render.com/docs/free) can take time to wake after inactivity. A static web host can serve the solo edition only.

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Change troop | Left / right or 1–8 | D-pad left / right |
| Change lane | Up / down | D-pad up / down |
| Deploy | Space | A |
| Rally a lane | R | LB |
| Switch commander power | E | RB |
| Cast selected power | X | X |
| Cancel queued order | Q | Y |
| Field guide | H | Back |
| Leave or concede | Esc | B |

Clicking a card and then a lane also deploys a troop. Press V or click the right stick from the title or map for online play. Use Enter to create a room, J to join and C to copy a room link. Online battles continue while viewing the help panel. If a connection drops, the server holds the match for up to 20 seconds after detecting the disconnect. Refresh the same tab to recover your seat.

## Optional GitHub Pages edition

To serve the campaign and Last Stand on GitHub Pages, use the [branch publishing setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) with the main branch and root folder. The static index.html reads the local artwork, audio and client code. Choosing Online 1v1 opens the [live multiplayer lobby](https://ember-pass.onrender.com/#online) on Render. Each site's solo progress stays in that site's browser storage.

## Run locally

Use Node.js 24 with npm. From this folder run

```sh
npm install
npm test
npm start
```

Open [localhost on port 3000](http://localhost:3000). For a local test, open the invite in a second tab on the same computer. A localhost link only works on the host computer. Set `PORT` to change the listening port.

Run `npm run offline` to generate a standalone `EmberPass.html` for solo play. The game stores solo progress in the current browser when storage is available.

## Project layout

- `server.js` manages seats, invitations, ready checks, reconnects, rematches and the simulation clock.
- `arena.js` handles movement, troop stats, attacks, supply, cooldowns and scoring. Clients send orders. The server simulates battles at 60 steps per second and broadcasts snapshots 15 times per second.
- `client.js` contains the canvas renderer, sound, controls, campaign, Last Stand and online interface.
- `build.js` assembles `page.html` and the numbered art and audio chunks in `assets/`. Keep the chunks in their original order.
- `test.js` checks deployment, all nine faction pairings with seats swapped, overtime, room access, reconnects and forfeits.
