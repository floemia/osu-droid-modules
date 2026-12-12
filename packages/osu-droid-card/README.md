# osu-droid-card

### [try the website!](https://floemia.github.io/osu-droid-modules/osu-droid-card)

generate a profile card from an osu!droid user with the help of [@floemia/osu-droid-tools](../osu-droid-tools/)!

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

// set your api key
OsuAPIRequestBuilder.setAPIKey(process.env.OSU_API_KEY);

// .create() accepts number (uid) | string (username) | DroidUser
const user = 177955 || 'floemiauwu' || (await DroidUser.get(177955));
const buffer = await DroidCard.create(user);

// the banner can be omitted with the third argument
const withoutBanner = await DroidCard.create(user, undefined, { includeBanner: false });

writeFileSync(`${user.id}.png`, buffer);
```

## examples

<img height="250" alt="image" src="./examples/floemiauwu.png" /> <img height="250" alt="image" src="./examples/John_Droid.png" /> <img height="250" alt="image" src="./examples/Kyshi.png" /> <img height="250" alt="image" src="./examples/Talentless.png" /> <img height="250" alt="image" src="./examples/bafplayer101.png" /> <img height="250" alt="image" src="./examples/NotTiano99.png" />
