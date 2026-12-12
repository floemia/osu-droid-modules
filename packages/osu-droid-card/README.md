# osu-droid-card

### [try the website!](https://floemia.github.io/osu-droid-modules/osu-droid-card)

generate a profile card from an osu!droid user with the help of [@floemia/osu-droid-tools](../osu-droid-tools/) and [@floemia/osu-droid-rx-tools](../osu-droid-rx-tools/)!

## requirements

- optionally, an osu!api v1 key. request one [here](https://osu.ppy.sh/home/account/edit#legacy-api).

## installation

```bash
npm install @floemia/osu-droid-card
```

## usage

```ts
import { DroidCard } from '@floemia/osu-droid-card';
import { OsuAPIRequestBuilder } from '@rian8337/osu-base';
import 'dotenv/config';
import { writeFileSync } from 'node:fs';

// .create() accepts number (uid) | string (username) | User
const user = 177955 || 'floemiauwu' || (await DroidUser.get(177955));
const buffer = await DroidCard.create(user);

// the banner can be skipped
const withoutBanner = await DroidCard.create(user, { includeBanner: false });

// users from the osudroid!rx server are supported too
const rxCard = await DroidCard.create('unclem', { server: 'rx' });

writeFileSync(`${user.id}.png`, buffer);
```

## examples

<img height="250" alt="Lift" src="./examples/Lift.png" /> <img height="250" alt="Willumina" src="./examples/Willumina.png" /> <img height="250" alt="MG_ReoNa" src="./examples/MG_ReoNa.png" /> <img height="250" alt="MG_Arcadia" src="./examples/MG_Arcadia.png" /> <img height="250" alt="SiestaEdward" src="./examples/SiestaEdward.png" /> <img height="250" alt="Kyshi" src="./examples/Kyshi.png" />
